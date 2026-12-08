import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// « base » = le chemin du site une fois publié sur GitHub Pages
// (https://promethee3.github.io/catalogue-sdv/)
export default defineConfig({
  base: '/catalogue-sdv/',
  plugins: [vue()],
  server: { port: 5173 },
  // La page « Feuillet » embarque l'outil de fabrication des PDF (environ 1,2 Mo) :
  // elle n'est chargée qu'en ouvrant un feuillet, puis gardée en cache par le navigateur.
  build: { chunkSizeWarningLimit: 1300 },
})
