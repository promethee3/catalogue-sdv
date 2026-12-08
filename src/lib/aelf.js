// Interrogation du service de l'AELF (zone Afrique) :
// nom du jour liturgique, année, couleur, références des lectures, refrain du psaume.
// Seules les références et le refrain sont utilisés (pas les textes complets).

const ZONE = 'afrique'
const DELAI = 10000 // 10 secondes au plus

const LIBELLES = {
  lecture_1: '1re lecture',
  lecture_2: '2e lecture',
  lecture_3: '3e lecture',
  lecture_4: '4e lecture',
  lecture_5: '5e lecture',
  lecture_6: '6e lecture',
  lecture_7: '7e lecture',
  psaume: 'Psaume',
  cantique: 'Cantique',
  sequence: 'Séquence',
  epitre: 'Épître',
  evangile: 'Évangile',
}

export function libelleLecture(type) {
  if (LIBELLES[type]) return LIBELLES[type]
  const m = type.match(/^psaume_?(\d+)$/)
  if (m) return `Psaume ${m[1]}`
  return type.charAt(0).toUpperCase() + type.slice(1).replace(/_/g, ' ')
}

const texteSimple = (html) =>
  (html ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;| /g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

// « Ps 62 (63), 2, 3-4, 5-6 » → « Ps 62 (63) » ; « 88 (89), 4-5 » → « Ps 88 (89) »
export function refPsaumeCourte(ref) {
  const debut = texteSimple(ref).split(',')[0].trim()
  return /^\d/.test(debut) ? `Ps ${debut}` : debut
}

// « 32ème dimanche du Temps Ordinaire (semaine IV du Psautier) » → sans la parenthèse
const nomJour = (nom) => texteSimple(nom).replace(/\s*\(semaine [^)]*psautier\)\s*/i, '').trim()

// Date ISO du lendemain (messe anticipée du samedi soir → lectures du dimanche)
export function lendemain(dateISO) {
  const d = new Date(`${dateISO}T12:00:00`)
  d.setDate(d.getDate() + 1)
  return d.toISOString().slice(0, 10)
}

/**
 * Renvoie { nom, annee, couleur, temps, degre, messes: [{ nom, lectures, psaume }] }
 * lectures = [{ type, libelle, ref, choix: [ref, ...] }] (première option = version longue)
 * psaume = { ref, refrain } ou null
 * Lève une erreur si le service ne répond pas.
 */
export async function chargerJourLiturgique(dateISO) {
  const controle = new AbortController()
  const minuterie = setTimeout(() => controle.abort(), DELAI)
  let donnees
  try {
    const rep = await fetch(`https://api.aelf.org/v1/messes/${dateISO}/${ZONE}`, { signal: controle.signal })
    if (!rep.ok) throw new Error(`AELF : réponse ${rep.status}`)
    donnees = await rep.json()
  } finally {
    clearTimeout(minuterie)
  }

  const i = donnees.informations ?? {}
  const messes = (donnees.messes ?? []).map((m) => {
    const parType = new Map()
    let psaume = null
    for (const l of m.lectures ?? []) {
      const estPsaume = /^psaume/.test(l.type)
      const ref = estPsaume ? refPsaumeCourte(l.ref) : texteSimple(l.ref)
      if (!ref) continue
      if (!parType.has(l.type)) parType.set(l.type, { type: l.type, libelle: libelleLecture(l.type), ref, choix: [] })
      const entree = parType.get(l.type)
      if (!entree.choix.includes(ref)) entree.choix.push(ref)
      if (estPsaume && !psaume) psaume = { ref, refrain: texteSimple(l.refrain_psalmique) }
    }
    return { nom: m.nom, lectures: [...parType.values()], psaume }
  })

  return {
    nom: nomJour(i.jour_liturgique_nom || i.ligne1),
    annee: i.annee || '',
    couleur: i.couleur || '',
    temps: i.temps_liturgique || '',
    degre: i.degre || i.fete || '',
    messes,
  }
}

// Messe proposée par défaut : « Messe du jour » s'il y en a plusieurs
export function messeParDefaut(jour) {
  return jour.messes.find((m) => /du jour/i.test(m.nom)) ?? jour.messes[0] ?? null
}
