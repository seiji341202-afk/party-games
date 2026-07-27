import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'inline',
      strategies: 'generateSW',

      includeAssets: [
        'icons/favicon.png',
        'icons/icon-180.png',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'splash-logo.png',
        'game-icons/*.png',
        'rules/*.png',
        'backgrounds/*.jpg',
        'backgrounds/*.jpeg',
        'backgrounds/*.png',
        'backgrounds/*.webp',
      ],

      manifest: {
        name: 'ミニゲーム広場',
        short_name: 'ミニゲーム広場',
        description: 'スマホ・タブレットで遊べるミニゲーム集',

        theme_color: '#0f172a',
        background_color: '#020617',

        display: 'standalone',
        start_url: '/',
        scope: '/',

        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },

      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        globPatterns: [
          '**/*.{js,css,html,ico,png,svg,json,jpg,jpeg,webp}',
        ],
        navigateFallback: '/index.html',
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],

  server: {
    host: true,
    port: 5176,
  },
});