import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { buildDefines } from './build-id'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/obZen/' : '/',
  define: buildDefines(),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      // Too big to download up front: each figure is kept once it has been opened. The network
      // comes first so a redrawn figure shows straight away; the kept one is for offline or slow signal.
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /\/figures\/.*\.avif$/, handler: 'NetworkFirst',
            // no-cache: ask whether it changed, or the browser's own cache can hand back the old one.
            options: { cacheName: 'figures', networkTimeoutSeconds: 3, fetchOptions: { cache: 'no-cache' } },
          },
        ],
      },
      manifest: {
        name: 'Obzen',
        short_name: 'Obzen',
        description: 'Personal command center for Pronit',
        theme_color: '#0a0a0a',
        background_color: '#0a0a0a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/obZen/',
        icons: [
          { src: 'icons/192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
}))
