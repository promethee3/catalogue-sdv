import { createRouter, createWebHashHistory } from 'vue-router'
import Accueil from './pages/Accueil.vue'
import Connexion from './pages/Connexion.vue'

// Adresses en « #/… » : indispensable sur GitHub Pages pour que
// le rechargement d'une page ne donne pas une erreur 404.
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'accueil', component: Accueil },
    { path: '/connexion', name: 'connexion', component: Connexion },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
