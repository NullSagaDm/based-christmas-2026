import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Based Christmas 2026 — isolated Vite build.
// Dev server: 127.0.0.1:5174 (loopback only). Production is served by server/static-server.mjs.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: '127.0.0.1', port: 5174, strictPort: true, proxy: { '/api': 'http://127.0.0.1:3301' } },
  preview: { host: '127.0.0.1', port: 4174, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    assetsInlineLimit: 2048,
  },
})
