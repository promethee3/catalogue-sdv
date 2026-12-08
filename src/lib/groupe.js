import { reactive, computed } from 'vue'
import { supabase } from './supabase.js'

// Réglages du groupe (nom, logo, contacts, prière…)
export const groupe = reactive({ etat: 'vide', donnees: null })

export async function chargerGroupe({ forcer = false } = {}) {
  if (groupe.etat === 'pret' && !forcer) return
  const { data, error } = await supabase.from('groupes').select('*').eq('slug', 'sdv').maybeSingle()
  if (error || !data) {
    groupe.etat = 'erreur'
    return
  }
  groupe.donnees = data
  groupe.etat = 'pret'
}

// Adresse complète d'une image : lien externe, ou fichier livré avec le site
export function adresseImage(chemin) {
  if (!chemin) return `${import.meta.env.BASE_URL}logo.png`
  return /^https?:\/\//.test(chemin) ? chemin : `${import.meta.env.BASE_URL}${chemin}`
}

export const logoGroupe = computed(() => adresseImage(groupe.donnees?.logo_url))
