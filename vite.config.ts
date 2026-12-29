import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const apiPaths = ['/auth', '/me', '/videos', '/docs', '/health'];
const apiUrl = process.env.API_URL ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: Object.fromEntries(apiPaths.map((path) => [path, apiUrl])),
  },
});
