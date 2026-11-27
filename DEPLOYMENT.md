# Multiplayer Tic-Tac-Toe — Production VM Deployment Guide

> **Created, Powered & Sponsored by Satyajit Mohapatra**

This guide walks through deploying the multiplayer Tic-Tac-Toe application on a fresh Ubuntu 22.04+ VM using Docker and Docker Compose.

---

## Architecture Overview

All traffic enters through a single **Nginx** container on port `80` (or `443` with SSL/TLS). Nginx serves the compiled React/Vite frontend directly as static files and reverse-proxies `/socket.io/` and `/health` to the Node.js **Backend** pool, using `ip_hash` sticky sessions. Backend replicas share Socket.IO rooms, events, and game state through **Redis**.

```text
                                 +----------------------------------------+
                                 |        Static Frontend (SPA)           |
                        / -----> |  /usr/share/nginx/html (React + Vite)  |
                       /         +----------------------------------------+
+--------+     +---------------+
| Client | --> |  Nginx :80    |                   +------------------+
|Browser |     | Reverse Proxy |                   |  Backend :3001   | --+
+--------+     |  (ip_hash)    | -- /socket.io/ -> |  Node + Express  |   |
               +---------------+ -- /health     -> |  + Socket.IO     |   |    +-------------+
                                                   +------------------+   +--> |  Redis :6379|
                                                   |  Backend :3001   |   |    |  Pub/Sub +  |
                                                   |  (Replica 2..N)  | --+    |  Game State |
                                                   +------------------+        +-------------+
                                                      ^                  ^
                                                      | @socket.io/      |
                                                      | redis-adapter    |
                                                      +------------------+
```

### Container Stack (`docker-compose.yml`)

1. **`nginx`** — Multi-stage image (`nginx/Dockerfile`) that compiles `@tictactoe/shared` and `frontend/`, then serves static assets and reverse-proxies WebSocket + API traffic using `nginx/nginx.conf`.
2. **`backend`** — Node.js + Express + Socket.IO server (`backend/Dockerfile`) listening on internal port `3001`.
3. **`redis`** — `redis:7-alpine` configured with `256mb` max memory and `allkeys-lru` eviction for ephemeral game state and Socket.IO Pub/Sub.

---

## Prerequisites

- **Operating System:** Ubuntu 22.04 LTS or Ubuntu 24.04 LTS (AWS EC2, DigitalOcean, GCP, Azure, Hetzner, etc.)
- **Minimum VM Specs:** 1 vCPU, 1 GB RAM, 10 GB disk
- **Access:** SSH access with a user that has `sudo` privileges

> **Tip for 1 GB RAM VMs:** Building the Vite + TypeScript frontend inside Docker can briefly spike memory usage. If your VM only has 1 GB RAM with no swap configured, consider adding a 2 GB swap file before building:
> ```bash
> sudo fallocate -l 2G /swapfile
> sudo chmod 600 /swapfile
> sudo mkswap /swapfile
> sudo swapon /swapfile
> echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
> ```

---

## Step 1: Initial Server Setup

Connect to your VM via SSH, update system packages, and install base utilities:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ufw
```

---

## Step 2: Install Docker & Docker Compose

Install Docker Engine (CE) and the Docker Compose v2 plugin from Docker's official APT repository:

```bash
# 1. Install prerequisite packages for HTTPS APT repositories
sudo apt install -y ca-certificates gnupg lsb-release

# 2. Add Docker's official GPG key
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

# 3. Add the Docker APT repository
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 4. Install Docker Engine, CLI, containerd, Buildx, and Compose plugin
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 5. Allow running docker without sudo (apply immediately with newgrp or re-login)
sudo usermod -aG docker "$USER"
newgrp docker

# 6. Verify installation
docker --version
docker compose version
```

---

## Step 3: Configure Firewall

Allow SSH, HTTP (port 80), and HTTPS (port 443) traffic through UFW:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

> **Cloud Provider Note:** Make sure ports `22`, `80`, and `443` are also allowed in your cloud provider's Security Group / Network Firewall settings.

---

## Step 4: Clone & Deploy

Clone the repository and build/start all 3 containers in detached mode:

```bash
git clone <your-repo-url> ~/tictactoe
cd ~/tictactoe

# (Optional) Create .env from template if you want to customize CORS_ORIGIN or ports
cp .env.example .env

# Build images and start redis, backend, and nginx
docker compose up -d --build
```

The first build compiles `shared`, `backend`, and `frontend` inside Docker. Subsequent builds use cached layers and finish much faster.

---

## Step 5: Verify

1. **Check running containers** (ensure `redis`, `backend`, and `nginx` are `Up` and healthy):
   ```bash
   docker compose ps
   ```

2. **Inspect logs** for any startup errors:
   ```bash
   docker compose logs -f
   ```
   *(Press `Ctrl+C` to stop following logs.)*

3. **Test the backend health endpoint through Nginx:**
   ```bash
   curl -i http://localhost/health
   ```
   Expected response: `HTTP/1.1 200 OK` from the backend service.

4. **Open in your browser:**
   Navigate to `http://<VM_IP>` (replace `<VM_IP>` with your VM's public IP address).

---

## Step 6: Horizontal Scaling

You can scale the `backend` service to multiple replicas without port conflicts because only `nginx` binds host port `80`:

```bash
docker compose up -d --scale backend=3
```

After scaling `backend` up or down on a running stack, reload Nginx so it re-resolves Docker's internal DNS for all new `backend` container IPs:

```bash
docker compose exec nginx nginx -s reload
```

### How Multi-Replica State Sharing Works

- **`@socket.io/redis-adapter`:** Connects every backend replica to Redis Pub/Sub. When a player connected to `backend-1` makes a move, emits a room event, or joins/leaves a game, the adapter broadcasts the Socket.IO event through Redis so `backend-2` and `backend-3` deliver it to opponents connected to them.
- **Shared Redis Game State:** Room and match state is stored in Redis rather than in-memory inside a single Node.js process, allowing any replica to handle requests or reconnects.
- **Nginx `ip_hash` Sticky Sessions:** Socket.IO starts with HTTP long-polling requests before upgrading to WebSocket. The `ip_hash` directive in `nginx/nginx.conf` pins each client IP to the same backend replica during the handshake so polling and upgrade frames do not split across different replicas.

---

## Step 7: SSL/TLS (Optional)

If you have a domain name (e.g., `tictactoe.example.com`) whose DNS `A` record points to `<VM_IP>`, you can enable HTTPS with Let's Encrypt Certbot:

1. **Install Certbot on the host VM:**
   ```bash
   sudo apt install -y certbot
   ```

2. **Obtain an SSL certificate** (temporarily stop `nginx` so Certbot can bind port `80` during verification):
   ```bash
   cd ~/tictactoe
   docker compose stop nginx
   sudo certbot certonly --standalone -d tictactoe.example.com
   ```
   Your certificates are saved under `/etc/letsencrypt/live/tictactoe.example.com/`.

3. **Mount certificates and expose port `443` in `docker-compose.yml`:**
   Uncomment port `443:443` and the `/etc/letsencrypt` volume mount under the `nginx` service:
   ```yaml
   nginx:
     ports:
       - "80:80"
       - "443:443"
     volumes:
       - /etc/letsencrypt:/etc/letsencrypt:ro
   ```

4. **Configure TLS in `nginx/nginx.conf`:**
   Update the `server` block to redirect HTTP to HTTPS and listen on `443 ssl`:
   ```nginx
   server {
       listen 80;
       server_name tictactoe.example.com;
       return 301 https://$host$request_uri;
   }

   server {
       listen 443 ssl;
       http2 on;
       server_name tictactoe.example.com;

       ssl_certificate     /etc/letsencrypt/live/tictactoe.example.com/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/tictactoe.example.com/privkey.pem;
       ssl_protocols       TLSv1.2 TLSv1.3;
       ssl_ciphers         HIGH:!aNULL:!MD5;

       root /usr/share/nginx/html;
       index index.html;

       # Keep the same /socket.io/, /health, static asset, and / locations here
   }
   ```

5. **Restrict `CORS_ORIGIN` in `.env` and rebuild/restart:**
   ```bash
   # In ~/tictactoe/.env
   CORS_ORIGIN=https://tictactoe.example.com

   docker compose up -d --build
   ```

6. **Automatic certificate renewal:**
   Certbot installs a systemd timer automatically. Add a deploy hook so Nginx reloads after renewals:
   ```bash
   sudo mkdir -p /etc/letsencrypt/renewal-hooks/pre /etc/letsencrypt/renewal-hooks/post
   echo '#!/bin/sh' | sudo tee /etc/letsencrypt/renewal-hooks/pre/stop-nginx.sh
   echo 'docker compose -f /home/'"$USER"'/tictactoe/docker-compose.yml stop nginx' | sudo tee -a /etc/letsencrypt/renewal-hooks/pre/stop-nginx.sh
   echo '#!/bin/sh' | sudo tee /etc/letsencrypt/renewal-hooks/post/start-nginx.sh
   echo 'docker compose -f /home/'"$USER"'/tictactoe/docker-compose.yml start nginx' | sudo tee -a /etc/letsencrypt/renewal-hooks/post/start-nginx.sh
   sudo chmod +x /etc/letsencrypt/renewal-hooks/pre/stop-nginx.sh /etc/letsencrypt/renewal-hooks/post/start-nginx.sh
   ```

---

## Maintenance

- **View backend logs:**
  ```bash
  docker compose logs backend
  docker compose logs -f backend   # Follow live logs
  ```

- **Restart all services:**
  ```bash
  docker compose restart
  ```

- **Deploy code updates:**
  ```bash
  cd ~/tictactoe
  git pull
  docker compose up -d --build
  ```

- **Monitor Redis memory usage:**
  ```bash
  docker compose exec redis redis-cli INFO memory
  ```

- **Stop the stack:**
  ```bash
  docker compose down
  ```

- **Clean up unused Docker images/build cache after updates:**
  ```bash
  docker image prune -f
  ```
