// Outils communs aux pages « Célébrations »

export const TYPES = [
  { id: 'dominicale', libelle: 'Messe dominicale' },
  { id: 'anticipee', libelle: 'Messe anticipée (samedi soir)' },
  { id: 'semaine', libelle: 'Messe de semaine' },
  { id: 'solennite', libelle: 'Solennité / fête' },
  { id: 'mariage', libelle: 'Mariage' },
  { id: 'funerailles', libelle: 'Funérailles' },
  { id: 'animation', libelle: 'Animation' },
  { id: 'autre', libelle: 'Autre' },
]
export const libelleType = (id) => TYPES.find((t) => t.id === id)?.libelle ?? id

export const MENTIONS = ['Récité', 'Proclamé', 'Psalmodié', 'Prêtre']

export const MODES = [
  { id: 'chants', libelle: 'Chant(s)' },
  { id: 'mention', libelle: 'Mention' },
  { id: 'psaume', libelle: 'Psaume du jour' },
  { id: 'absent', libelle: 'Absent' },
]

export const COULEURS = {
  vert: { libelle: 'Vert', teinte: '#2f7d4f' },
  violet: { libelle: 'Violet', teinte: '#6b3fa0' },
  blanc: { libelle: 'Blanc', teinte: '#f4f1e8' },
  rouge: { libelle: 'Rouge', teinte: '#b3261e' },
  rose: { libelle: 'Rose', teinte: '#d98bb0' },
  noir: { libelle: 'Noir', teinte: '#222' },
}

// Le « Psaume du jour » n'est proposé que pour le Graduel / Psaume
export const acceptePsaume = (libelle) => /graduel|psaume/i.test(libelle ?? '')

// Type proposé selon le jour de la semaine
export function typeSelonDate(dateISO) {
  const jour = new Date(`${dateISO}T12:00:00`).getDay()
  if (jour === 0) return 'dominicale'
  if (jour === 6) return 'anticipee'
  return 'semaine'
}

export const dateLongue = (dateISO) =>
  new Date(`${dateISO}T12:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

export const dateHeure = (iso) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const aujourdhui = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

// Moments d'une nouvelle célébration : tous les moments du groupe, dans l'ordre,
// réglés selon le modèle (un moment absent du modèle est « absent »)
export function momentsDepuisModele(rubriques, modele) {
  const reglages = new Map((modele?.moments ?? []).map((m) => [m.rubrique_id, m]))
  return rubriques.map((r) => {
    const reglage = reglages.get(r.id)
    let mode = modele ? reglage?.mode ?? 'absent' : 'chants'
    if (mode === 'psaume' && !acceptePsaume(r.libelle)) mode = 'chants'
    return {
      rubrique_id: r.id,
      libelle: r.libelle,
      mode,
      mention: reglage?.mention ?? '',
      chants: [],
      psaume: { ref: '', refrain: '' },
    }
  })
}

// Copie des moments d'une ancienne célébration (« repartir de celle-ci »)
export function momentsDepuisCelebration(rubriques, ancienne) {
  const anciens = new Map((ancienne.moments ?? []).map((m) => [m.rubrique_id, m]))
  const liste = rubriques.map((r) => {
    const a = anciens.get(r.id)
    return a
      ? { ...JSON.parse(JSON.stringify(a)), libelle: r.libelle, psaume: { ref: '', refrain: '' } }
      : { rubrique_id: r.id, libelle: r.libelle, mode: 'absent', mention: '', chants: [], psaume: { ref: '', refrain: '' } }
  })
  return liste
}

// Applique les informations de l'AELF à une célébration
export function appliquerAelf(celebration, jour, messe) {
  celebration.titre = jour.nom
  celebration.annee = jour.annee
  celebration.couleur = jour.couleur
  celebration.temps_liturgique = jour.temps
  celebration.degre = jour.degre
  celebration.messe_aelf = jour.messes.length > 1 ? messe?.nom ?? null : null
  celebration.lectures = (messe?.lectures ?? []).map((l) => ({ ...l, choix: [...l.choix] }))
  if (messe?.psaume) {
    for (const m of celebration.moments) {
      if (acceptePsaume(m.libelle)) m.psaume = { ...messe.psaume }
    }
  }
}
