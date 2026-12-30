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
      // Too big to download up front: each figure is kept once it has been opened.
      workbox: {
        runtimeCaching: [
          { urlPattern: /\/figures\/.*\.webp$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'figures' } },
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
