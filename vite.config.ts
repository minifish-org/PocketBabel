import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  optimizeDeps: { include: ['@huggingface/transformers'] },
  resolve: {
    alias: [{ find: /^onnxruntime-web$/, replacement: 'onnxruntime-web/wasm' }],
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'PocketBabel',
        short_name: 'PocketBabel',
        description: 'Offline-ready English/Chinese translation in the browser.',
        theme_color: '#245bea',
        background_color: '#f4f8ff',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,wasm,css,html,svg,png,webp,ico,webmanifest}'],
        maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
        clientsClaim: true,
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Keep the UI kit cacheable across changes to PocketBabel itself.
        manualChunks(id) {
          if (id.includes('/vendor/liquid-glass/') || id.includes('/node_modules/@ui-sdk/')) {
            return 'liquid-glass';
          }
        },
      },
    },
  },
  worker: {
    format: 'es',
  },
});
