/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        xMark: {
          DEFAULT: '#06b6d4',
          light: '#22d3ee',
          dark: '#0891b2',
        },
        oMark: {
          DEFAULT: '#f43f5e',
          light: '#fb7185',
          dark: '#e11d48',
        },
      },
      keyframes: {
        'cell-pop': {
          '0%': { transform: 'scale(0.85)', opacity: '0.5' },
          '60%': { transform: 'scale(1.04)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'win-pulse': {
          '0%, 100%': {
            transform: 'scale(1)',
            boxShadow: '0 0 0 0 rgba(16, 185, 129, 0.45)',
          },
          '50%': {
            transform: 'scale(1.03)',
            boxShadow: '0 0 24px 4px rgba(16, 185, 129, 0.4)',
          },
        },
        'turn-pulse': {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.35)', opacity: '0.55' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(16px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'score-pop': {
          '0%': { transform: 'scale(1)' },
          '40%': { transform: 'scale(1.28)' },
          '100%': { transform: 'scale(1)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        'cell-pop': 'cell-pop 0.25s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'win-pulse': 'win-pulse 1.5s ease-in-out infinite',
        'turn-pulse': 'turn-pulse 1.4s ease-in-out infinite',
        'fade-in': 'fade-in 0.25s ease-out forwards',
        'slide-up': 'slide-up 0.3s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'score-pop': 'score-pop 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        'float-slow': 'float-slow 3.5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
