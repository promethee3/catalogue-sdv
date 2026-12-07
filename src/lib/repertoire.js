import { reactive } from 'vue'
import { supabase } from './supabase.js'
import { normaliser, comparerTitres } from './texte.js'

// Le répertoire est chargé une fois, puis gardé en mémoire pendant la visite.
// La recherche et les filtres se font ensuite directement dans le navigateur.
export const repertoire = reactive({
  etat: 'vide', // vide | chargement | pret | erreur
  chants: [],
  rubriques: [],
})

// Recherche et filtres conservés quand on ouvre une fiche puis qu'on revient
export const filtres = reactive({
  recherche: '',
  rubriques: [], // identifiants des moments choisis
})

const CHAMPS = `
  id, titre, incipit, paroles, tonalite, tonalite_alt, rythme, style,
  connu_assemblee, auteur, lien_partition, lien_audio, lien_video, modifie_le,
  chants_rubriques ( rubrique_id )
`

function preparer(chant, rubriquesParId) {
  const rubriques = (chant.chants_rubriques ?? [])
    .map((cr) => rubriquesParId.get(cr.rubrique_id))
    .filter(Boolean)
    .sort((a, b) => a.ordre - b.ordre)
  const paroles = Array.isArray(chant.paroles) ? chant.paroles : []
  return {
    ...chant,
    paroles,
    rubriques,
    // Texte de recherche : titre, sous-titre, paroles
    _recherche: normaliser([chant.titre, chant.incipit, ...paroles.map((b) => b.texte)].join(' ')),
  }
}

export async function chargerRepertoire({ forcer = false } = {}) {
  if (repertoire.etat === 'chargement') return
  if (repertoire.etat === 'pret' && !forcer) return
  repertoire.etat = 'chargement'

  const [r, c] = await Promise.all([
    supabase.from('rubriques').select('id, libelle, ordre').eq('actif', true).order('ordre'),
    supabase.from('chants').select(CHAMPS),
  ])
  if (r.error || c.error) {
    repertoire.etat = 'erreur'
    return
  }

  const rubriquesParId = new Map(r.data.map((x) => [x.id, x]))
  repertoire.rubriques = r.data
  repertoire.chants = c.data
    .map((chant) => preparer(chant, rubriquesParId))
    .sort((a, b) => comparerTitres(a.titre, b.titre))
  repertoire.etat = 'pret'
}

// Applique la recherche (tous les mots doivent être présents)
// et les filtres (un chant d'au moins un des moments choisis)
export function filtrerChants(chants, { recherche, rubriques }) {
  const mots = normaliser(recherche).split(/\s+/).filter(Boolean)
  const choisies = new Set(rubriques)
  return chants.filter((chant) => {
    if (choisies.size && !chant.rubriques.some((r) => choisies.has(r.id))) return false
    return mots.every((mot) => chant._recherche.includes(mot))
  })
}
