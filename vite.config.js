import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// « base » = le chemin du site une fois publié sur GitHub Pages
// (https://promethee3.github.io/catalogue-sdv/)
export default defineConfig({
  base: '/catalogue-sdv/',
  plugins: [vue()],
  server: { port: 5173 },
})
