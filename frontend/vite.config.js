import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En desarrollo Vite corre en :5173 y reenvía /api al backend FastAPI en :8000.
// En producción no se usa: FastAPI sirve la carpeta dist/ y la API en el mismo puerto.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
  build: {
    outDir: 'dist',
  },
})
