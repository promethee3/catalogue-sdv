// Outils pour le formulaire de chant et la validation des contributions

export const CHAMPS_TEXTE = [
  { cle: 'titre', libelle: 'Titre' },
  { cle: 'incipit', libelle: 'Sous-titre / incipit' },
  { cle: 'auteur', libelle: 'Auteur / compositeur' },
  { cle: 'tonalite', libelle: 'Tonalité habituelle' },
  { cle: 'tonalite_alt', libelle: 'Tonalité alternative' },
  { cle: 'rythme', libelle: 'Rythme / tempo' },
  { cle: 'style', libelle: 'Style' },
  { cle: 'lien_partition', libelle: 'Lien partition' },
  { cle: 'lien_audio', libelle: 'Lien audio' },
  { cle: 'lien_video', libelle: 'Lien vidéo' },
]

// Fiche vide
export function contenuVide() {
  const c = { paroles: [], rubriques: [], connu_assemblee: false }
  for (const { cle } of CHAMPS_TEXTE) c[cle] = ''
  return c
}

// Contenu modifiable à partir d'un chant du répertoire
export function contenuDepuisChant(chant) {
  const c = contenuVide()
  for (const { cle } of CHAMPS_TEXTE) c[cle] = chant[cle] ?? ''
  c.connu_assemblee = !!chant.connu_assemblee
  c.paroles = (chant.paroles ?? []).map((b) => ({ type: b.type, label: b.label ?? '', texte: b.texte ?? '' }))
  c.rubriques = (chant.rubriques ?? []).map((r) => r.id)
  return c
}

// Contenu propre, prêt à être enregistré
export function contenuNettoye(c) {
  const propre = { connu_assemblee: !!c.connu_assemblee }
  for (const { cle } of CHAMPS_TEXTE) propre[cle] = (c[cle] ?? '').trim()
  propre.paroles = (c.paroles ?? [])
    .map((b) => ({
      type: b.type === 'refrain' ? 'refrain' : 'couplet',
      label: (b.label ?? '').trim(),
      texte: (b.texte ?? '').replace(/[ \t]+\n/g, '\n').trim(),
    }))
    .filter((b) => b.texte)
  propre.rubriques = [...new Set(c.rubriques ?? [])]
  return propre
}

export function lienValide(url) {
  if (!url) return true
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------
// Découpage automatique de paroles collées
// Reconnaît : « R/ », « R) », « Ref : », « Refrain : », « Ref1 : », « R2/ »
//             « 1) », « 1. », « 1/ », « 1- », « 1)&2) », « 1 et 2) »
// Une ligne vide termine le bloc en cours.
// ---------------------------------------------------------------------
const REFRAIN = /^(?:refrain|ref|r)\s*(\d*)\s*(?:\/|\)|:|\s-\s)\s*/i
const COUPLETS_GROUPES = /^(\d+)\s*\)?\s*(?:&|et)\s*(\d+)\s*[).:/-]\s*/i
const COUPLET = /^(\d+)\s*[).:/-]\s*(?!\d)/

export function decouperParoles(texte) {
  const blocs = []
  let courant = null

  const ouvrir = (type, label, debut) => {
    courant = { type, label, texte: debut }
    blocs.push(courant)
  }

  for (const ligneBrute of (texte ?? '').replace(/\r/g, '').split('\n')) {
    const ligne = ligneBrute.trim()
    if (!ligne) {
      courant = null
      continue
    }
    let m
    if ((m = ligne.match(COUPLETS_GROUPES))) {
      ouvrir('couplet', `${m[1]} & ${m[2]}`, ligne.slice(m[0].length))
    } else if ((m = ligne.match(REFRAIN)) && (m[0].trim().length > 1 || /^r\s*[/)]/i.test(ligne))) {
      ouvrir('refrain', m[1] ?? '', ligne.slice(m[0].length))
    } else if ((m = ligne.match(COUPLET))) {
      ouvrir('couplet', m[1], ligne.slice(m[0].length))
    } else if (courant) {
      courant.texte = courant.texte ? `${courant.texte}\n${ligne}` : ligne
    } else {
      ouvrir('couplet', '', ligne)
    }
  }
  return blocs.map((b) => ({ ...b, texte: b.texte.trim() })).filter((b) => b.texte)
}

// ---------------------------------------------------------------------
// Comparaison mot à mot (pour mettre en évidence les changements)
// Renvoie une liste de morceaux { type: 'egal' | 'ajout' | 'retrait', texte }
// ---------------------------------------------------------------------
export function comparerTextes(avant = '', apres = '') {
  const a = avant.split(/(\s+)/).filter(Boolean)
  const b = apres.split(/(\s+)/).filter(Boolean)
  const n = a.length
  const m = b.length
  // Table de la plus longue sous-suite commune
  const t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
    }
  }
  const morceaux = []
  const pousser = (type, texte) => {
    const dernier = morceaux[morceaux.length - 1]
    if (dernier?.type === type) dernier.texte += texte
    else morceaux.push({ type, texte })
  }
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) { pousser('egal', a[i]); i++; j++ }
    else if (t[i + 1][j] >= t[i][j + 1]) { pousser('retrait', a[i]); i++ }
    else { pousser('ajout', b[j]); j++ }
  }
  while (i < n) pousser('retrait', a[i++])
  while (j < m) pousser('ajout', b[j++])
  return morceaux
}

export function etiquetteBloc(bloc) {
  if (bloc.type === 'refrain') return bloc.label ? `R${bloc.label}/` : 'R/'
  return bloc.label ? `${bloc.label})` : ''
}
