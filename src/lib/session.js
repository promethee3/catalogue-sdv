import { reactive, computed } from 'vue'
import { supabase } from './supabase.js'

// État de connexion partagé par toutes les pages
export const session = reactive({
  pret: false,        // la vérification initiale est terminée
  utilisateur: null,  // compte Supabase connecté (ou null)
  membre: null,       // fiche « membres » : rôle, nom, actif
})

export const estConnecte = computed(() => !!session.utilisateur)
export const estAdmin = computed(() => session.membre?.role === 'admin' && session.membre?.actif)

async function chargerMembre(utilisateur) {
  if (!utilisateur) {
    session.membre = null
    return
  }
  const { data, error } = await supabase
    .from('membres')
    .select('nom_affiche, role, actif')
    .eq('id', utilisateur.id)
    .maybeSingle()
  session.membre = error ? null : data
}

export function demarrerSession() {
  supabase.auth.onAuthStateChange((_evenement, s) => {
    session.utilisateur = s?.user ?? null
    // Différé : Supabase déconseille d'appeler la base directement ici
    setTimeout(async () => {
      await chargerMembre(session.utilisateur)
      session.pret = true
    }, 0)
  })
}

export async function seConnecter(email, motDePasse) {
  const { error } = await supabase.auth.signInWithPassword({ email, password: motDePasse })
  if (!error) return null
  if (error.message?.includes('Invalid login credentials')) return 'Adresse e-mail ou mot de passe incorrect.'
  if (error.message?.includes('Email not confirmed')) return 'Cette adresse e-mail n’a pas encore été confirmée.'
  return 'La connexion a échoué. Vérifiez votre connexion internet et réessayez.'
}

export async function seDeconnecter() {
  await supabase.auth.signOut()
}
