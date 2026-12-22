import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// VISTA=1 genera una versión para ver dentro de Claude (rutas relativas, sin service worker)
const vista = process.env.VISTA === '1'

export default defineConfig({
  base: vista ? './' : '/',
  define: { 'import.meta.env.VITE_VISTA': JSON.stringify(vista ? '1' : '') },
  plugins: [
    react(),
    !vista && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'logo.png'],
      manifest: {
        name: 'El Bunker',
        short_name: 'El Bunker',
        description: 'Cuentas del local de El Bunker',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#141413',
        theme_color: '#141413',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,ico,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html'
      }
    })
  ].filter(Boolean),
  build: { chunkSizeWarningLimit: 1500 }
})
