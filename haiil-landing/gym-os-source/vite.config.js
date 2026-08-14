import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/gym-os/',
  build: {
    outDir: '../gym-os',
    emptyOutDir: true,
  },
  server: {
    port: 3005,
    strictPort: true,
  }
})
