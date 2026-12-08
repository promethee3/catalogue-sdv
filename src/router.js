import { createRouter, createWebHashHistory } from 'vue-router'
import Accueil from './pages/Accueil.vue'
import Repertoire from './pages/Repertoire.vue'
import Chant from './pages/Chant.vue'
import Connexion from './pages/Connexion.vue'
import { session, attendreSession, estConnecte, estMembreActif, estAdmin } from './lib/session.js'

// Pages réservées, chargées seulement quand on en a besoin
const ChantFormulaire = () => import('./pages/ChantFormulaire.vue')
const MesPropositions = () => import('./pages/MesPropositions.vue')
const AValider = () => import('./pages/AValider.vue')
const Membres = () => import('./pages/Membres.vue')
const Reglages = () => import('./pages/Reglages.vue')
const MonCompte = () => import('./pages/MonCompte.vue')
const Celebrations = () => import('./pages/Celebrations.vue')
const CelebrationEditeur = () => import('./pages/CelebrationEditeur.vue')
const Modeles = () => import('./pages/Modeles.vue')
const Feuillet = () => import('./pages/Feuillet.vue')
const ImagesFete = () => import('./pages/ImagesFete.vue')

// Adresses en « #/… » : indispensable sur GitHub Pages pour que
// le rechargement d'une page ne donne pas une erreur 404.
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'accueil', component: Accueil },
    { path: '/repertoire', name: 'repertoire', component: Repertoire },
    { path: '/chants/nouveau', component: ChantFormulaire, meta: { membre: true } },
    { path: '/chants/:id', name: 'chant', component: Chant },
    { path: '/chants/:id/modifier', component: ChantFormulaire, meta: { membre: true } },
    { path: '/propositions/:pid/modifier', component: ChantFormulaire, meta: { membre: true } },
    { path: '/mes-propositions', component: MesPropositions, meta: { membre: true } },
    { path: '/celebrations', component: Celebrations, meta: { membre: true } },
    { path: '/celebrations/:id', component: CelebrationEditeur, meta: { membre: true } },
    { path: '/celebrations/:id/feuillet', component: Feuillet, meta: { membre: true } },
    { path: '/admin/modeles', component: Modeles, meta: { admin: true } },
    { path: '/admin/images', component: ImagesFete, meta: { admin: true } },
    { path: '/admin/a-valider', component: AValider, meta: { admin: true } },
    { path: '/admin/comptes', component: Membres, meta: { admin: true } },
    { path: '/admin/reglages', component: Reglages, meta: { admin: true } },
    { path: '/mon-compte', component: MonCompte, meta: { connecte: true } },
    { path: '/connexion', name: 'connexion', component: Connexion },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: (_vers, _depuis, position) => position ?? { top: 0 },
})

// Contrôle d'accès aux pages (la base applique de toute façon ses propres règles)
router.beforeEach(async (vers) => {
  const protegee = vers.meta.connecte || vers.meta.membre || vers.meta.admin
  if (!protegee && vers.path !== '/connexion' && !session.pret) return true
  await attendreSession()

  // Mot de passe provisoire : il faut d'abord le changer
  if (session.membre?.doit_changer_mdp && vers.path !== '/mon-compte') return '/mon-compte'

  if (!protegee) return true
  if (!estConnecte.value) return { path: '/connexion', query: { suite: vers.fullPath } }
  if (vers.meta.admin && !estAdmin.value) return '/'
  if (vers.meta.membre && !estMembreActif.value) return '/'
  return true
})
