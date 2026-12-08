import { reactive, computed } from 'vue'
import { supabase } from './supabase.js'

// État de connexion partagé par toutes les pages
export const session = reactive({
  pret: false,        // la vérification initiale est terminée
  utilisateur: null,  // compte Supabase connecté (ou null)
  membre: null,       // fiche « membres » : rôle, nom, actif…
  enAttente: 0,       // nombre de propositions à valider (administrateur)
  reponses: 0,        // réponses non vues à ses propositions (contributeur)
})

export const estConnecte = computed(() => !!session.utilisateur)
export const estMembreActif = computed(() => !!session.membre?.actif)
export const estAdmin = computed(() => session.membre?.role === 'admin' && !!session.membre?.actif)

let promessePret = null
let resoudrePret = null

// Permet d'attendre la fin de la vérification initiale (utile au routeur)
export function attendreSession() {
  if (session.pret) return Promise.resolve()
  if (!promessePret) promessePret = new Promise((r) => (resoudrePret = r))
  return promessePret
}

export async function chargerMembre() {
  const utilisateur = session.utilisateur
  if (!utilisateur) {
    session.membre = null
    session.enAttente = 0
    session.reponses = 0
    return
  }
  const { data, error } = await supabase
    .from('membres')
    .select('id, nom_affiche, email, role, actif, doit_changer_mdp')
    .eq('id', utilisateur.id)
    .maybeSingle()
  session.membre = error ? null : data
  await compterEnAttente()
}

export async function compterEnAttente() {
  if (!estAdmin.value) {
    session.enAttente = 0
    await compterReponses()
    return
  }
  const { count } = await supabase
    .from('propositions')
    .select('id', { count: 'exact', head: true })
    .eq('statut', 'en_attente')
  session.enAttente = count ?? 0
}

// Contributeur : réponses (publication ou refus) pas encore vues
export async function compterReponses() {
  if (!session.utilisateur || estAdmin.value) {
    session.reponses = 0
    return
  }
  const { count } = await supabase
    .from('propositions')
    .select('id', { count: 'exact', head: true })
    .eq('auteur_id', session.utilisateur.id)
    .eq('vue_par_auteur', false)
  session.reponses = count ?? 0
}

export async function marquerReponsesVues() {
  if (!session.reponses) return
  await supabase.rpc('marquer_propositions_vues')
  session.reponses = 0
}

export function demarrerSession() {
  supabase.auth.onAuthStateChange((evenement, s) => {
    const avant = session.utilisateur?.id
    session.utilisateur = s?.user ?? null
    // Inutile de recharger la fiche membre lors du simple renouvellement du jeton
    if (evenement === 'TOKEN_REFRESHED' && avant === session.utilisateur?.id && session.pret) return
    // Différé : Supabase déconseille d'appeler la base directement ici
    setTimeout(async () => {
      await chargerMembre()
      session.pret = true
      resoudrePret?.()
    }, 0)
  })
}

export async function seConnecter(email, motDePasse) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: motDePasse })
  if (!error) {
    // Charge tout de suite le rôle, pour que la page suivante le connaisse
    session.utilisateur = data.user
    await chargerMembre()
    return null
  }
  if (error.message?.includes('Invalid login credentials')) return 'Adresse e-mail ou mot de passe incorrect.'
  if (error.message?.includes('Email not confirmed')) return 'Cette adresse e-mail n’a pas encore été confirmée.'
  return 'La connexion a échoué. Vérifiez votre connexion internet et réessayez.'
}

export async function seDeconnecter() {
  await supabase.auth.signOut()
}

export async function changerMotDePasse(nouveau) {
  const { error } = await supabase.auth.updateUser({ password: nouveau })
  if (error) {
    if (/different from the old/i.test(error.message)) return 'Le nouveau mot de passe doit être différent de l’ancien.'
    if (/weak|at least|characters/i.test(error.message)) return 'Mot de passe trop faible : au moins 8 caractères.'
    return 'Le changement a échoué. Réessayez.'
  }
  await supabase.rpc('mot_de_passe_change')
  if (session.membre) session.membre.doit_changer_mdp = false
  return null
}
