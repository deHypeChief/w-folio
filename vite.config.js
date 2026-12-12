import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 127.0.0.1: Spotify only accepts loopback-IP redirect URIs (not localhost)
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
});
