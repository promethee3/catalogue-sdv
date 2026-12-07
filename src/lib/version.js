import { ref, watch } from 'vue'

// Les trois versions d'affichage (cahier des charges, section 5)
export const VERSIONS = [
  { id: 'fideles', libelle: 'Fidèles', aide: 'Paroles seules' },
  { id: 'groupe', libelle: 'Groupe', aide: 'Paroles et liens médias' },
  { id: 'instrumentistes', libelle: 'Instrumentistes', aide: 'Paroles, liens et informations techniques' },
]

const CLE = 'sdv-version'
const enregistree = localStorage.getItem(CLE)

// Version choisie, mémorisée sur l'appareil (par défaut : Groupe)
export const version = ref(VERSIONS.some((v) => v.id === enregistree) ? enregistree : 'groupe')

watch(version, (v) => localStorage.setItem(CLE, v))

export const voitLiens = (v) => v === 'groupe' || v === 'instrumentistes'
export const voitTechnique = (v) => v === 'instrumentistes'
