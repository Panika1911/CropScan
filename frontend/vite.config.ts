import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  server: { host: true, port: 5173 },
  build: { chunkSizeWarningLimit: 700 },
})
