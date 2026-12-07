import { createRouter, createWebHashHistory } from 'vue-router'
import Repertoire from './pages/Repertoire.vue'
import Chant from './pages/Chant.vue'
import Connexion from './pages/Connexion.vue'

// Adresses en « #/… » : indispensable sur GitHub Pages pour que
// le rechargement d'une page ne donne pas une erreur 404.
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'repertoire', component: Repertoire },
    { path: '/chants/:id', name: 'chant', component: Chant },
    { path: '/connexion', name: 'connexion', component: Connexion },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: (_vers, _depuis, position) => position ?? { top: 0 },
})
