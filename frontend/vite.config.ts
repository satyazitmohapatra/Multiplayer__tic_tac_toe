import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function resolveSharedSrcPath(): string {
  const pathname = decodeURIComponent(
    new URL('../shared/src', import.meta.url).pathname
  );
  // Strip leading slash before Windows drive letters (e.g., /C:/... -> C:/...)
  return pathname.replace(/^\/([A-Za-z]:\/)/, '$1');
}

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@tictactoe/shared': resolveSharedSrcPath(),
    },
  },
  server: {
    port: 5173,
    fs: {
      allow: ['..'],
    },
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
