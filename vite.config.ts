import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['pengu-blue.svg', 'pengu-pink.svg'],
      manifest: {
        name: 'Penguin Study',
        short_name: 'Penguin',
        description: 'Organizza lo studio con i pudgy penguins',
        theme_color: '#7BB8E8',
        background_color: '#FDF6FA',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          // Nomi nuovi rispetto alle icone del pinguino di prima, così browser e
          // sistema operativo non riusano quelle vecchie dalla cache
          { src: 'pengu-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pengu-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pengu-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});