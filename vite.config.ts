import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const target = process.env.API_URL ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '^/api/(auth|me|videos)([/?]|$)': {
        target,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '^/api([/?]|$)': { target, bypass: () => false },
    },
  },
});
