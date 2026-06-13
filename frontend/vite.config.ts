import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// base нужен для деплоя на GitHub Pages (project site: https://<user>.github.io/project/)
export default defineConfig({
  base: process.env.VITE_BASE ?? "/",
  plugins: [react()],
})
