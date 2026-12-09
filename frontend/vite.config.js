import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// In development Vite serves the app on :5173 and forwards API and WebSocket
// calls to the Express backend on :4000. `npm run build` writes dist/, which
// the backend serves on :4000.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'coffee-shop-logo.png',
        'pwa-180x180.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-512x512-maskable.png'
      ],
      manifest: {
        name: 'Coffee Shop',
        short_name: 'Coffee Shop',
        description: 'Browse the Coffee Shop menu and order your favorites.',
        theme_color: '#26150f',
        background_color: '#faf8f6',
        display: 'standalone',
        start_url: '/shop',
        scope: '/',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: '/pwa-512x512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//, /^\/ws(?:\/|$)/]
      },
      devOptions: { enabled: false }
    })
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/ws': { target: 'ws://localhost:4000', ws: true }
    }
  }
});
