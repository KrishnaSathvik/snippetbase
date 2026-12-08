import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [
    react(),
    !isSsrBuild &&
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg'],
        manifest: {
          name: 'SnippetBase',
          short_name: 'SnippetBase',
          description: 'Practical code snippets and cheat sheets for developers.',
          theme_color: '#0C1017',
          background_color: '#0C1017',
          display: 'standalone',
          icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
          start_url: '/',
          scope: '/',
        },
        workbox: {
          // Pages are pre-rendered HTML; cache them as they are visited rather
          // than precaching every page up front.
          globPatterns: ['**/*.{js,css,svg}', '**/*-latin-wght-normal-*.woff2'],
          navigateFallback: null,
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: { cacheName: 'pages', networkTimeoutSeconds: 4, expiration: { maxEntries: 150 } },
            },
          ],
        },
      }),
  ].filter(Boolean),
  server: { port: 3001 },
  test: { environment: 'node', include: ['tests/**/*.test.{js,jsx}'] },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: isSsrBuild
      ? {}
      : {
          output: {
            manualChunks(id) {
              if (id.includes('/src/data/')) return 'content';
              if (/node_modules\/(react|react-dom|react-router|scheduler|@remix-run)\//.test(id)) return 'react';
              return undefined;
            },
          },
        },
  },
}));
