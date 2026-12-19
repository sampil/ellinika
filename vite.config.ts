import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/ellinika/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // шрифты тоже в офлайн-кэш: приложение должно работать без сети
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,webp}'] },
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Ellinika',
        short_name: 'Ellinika',
        description: 'Тренажёр греческого по своей тетради',
        lang: 'ru',
        display: 'standalone',
        start_url: '/ellinika/',
        scope: '/ellinika/',
        theme_color: '#2459c9',
        background_color: '#f1f3f0',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['fake-indexeddb/auto', './tests/setup.ts'],
  },
});
