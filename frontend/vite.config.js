import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development Vite serves the app on :5173 and forwards API and WebSocket
// calls to the Express backend on :4000. `npm run build` writes dist/, which
// the backend serves on :4000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/ws': { target: 'ws://localhost:4000', ws: true }
    }
  }
});
