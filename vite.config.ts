import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// On GitHub Pages the app is served from https://<user>.github.io/<repo>/,
// so the build needs a base path. BASE_PATH is set by the deploy workflow
// from the repository name, which keeps a repo rename from breaking the build.
const base = process.env.BASE_PATH ?? '/MacroLog/'

export default defineConfig(({ command, isPreview }) => ({
  // The dev server runs at the root for convenience; the build and the
  // preview of that build both use the Pages base path, so what is previewed
  // is exactly what is deployed.
  base: command === 'build' || isPreview ? base : '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      workbox: {
        // Everything, including the barcode scanner's WASM, is precached so
        // the app works in airplane mode after the first load.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,wasm,woff2}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
      manifest: {
        name: 'MacroLog',
        short_name: 'MacroLog',
        description: 'Offline macro tracker. All data stays on this device.',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#0B0B0C',
        background_color: '#0B0B0C',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}))
