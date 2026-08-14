import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/affiliate/',
  build: {
    outDir: '../affiliate',
    emptyOutDir: true
  }
})
