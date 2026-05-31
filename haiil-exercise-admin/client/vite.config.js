import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/exercise-admin/',
  plugins: [react()],
  server: {
    port: 3003,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:5001',
      '/uploads': 'http://localhost:5001'
    }
  }
})
