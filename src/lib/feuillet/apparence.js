// Apparence du feuillet : thèmes de couleurs, bordures et motifs décoratifs.
// Les motifs sont dessinés ici (formes simples, libres de droits), dans un carré de 100 × 100.

// ---------- Thèmes ----------
// Les paroles restent toujours en noir ; le thème colore titres, moments, cadre et décor.
export const THEMES = [
  { id: 'classique', libelle: 'Classique SDV', aide: 'Bleu nuit et or', couleurs: { titre: '#0f1f4b', moment: '#14254f', cadre: '#9c7a2c', message: '#0f1f4b', motif: '#b08a2e' } },
  { id: 'ordinaire', libelle: 'Temps ordinaire', aide: 'Vert', couleurs: { titre: '#1f5e3a', moment: '#1f5e3a', cadre: '#3f8a5c', message: '#1f5e3a', motif: '#3f8a5c' } },
  { id: 'violet', libelle: 'Avent / Carême', aide: 'Violet', couleurs: { titre: '#4b2a7b', moment: '#4b2a7b', cadre: '#7b56ad', message: '#5d3591', motif: '#7b56ad' } },
  { id: 'fete', libelle: 'Noël / Pâques', aide: 'Blanc et or', couleurs: { titre: '#7d5e17', moment: '#6e5214', cadre: '#c9a24a', message: '#9c7a2c', motif: '#c9a24a' } },
  { id: 'rouge', libelle: 'Pentecôte / martyrs', aide: 'Rouge', couleurs: { titre: '#9e1f1a', moment: '#9e1f1a', cadre: '#c0443c', message: '#9e1f1a', motif: '#c0443c' } },
]

// Thème proposé selon la couleur liturgique du jour (donnée par l'AELF)
const THEME_SELON_COULEUR = { vert: 'ordinaire', violet: 'violet', rose: 'violet', blanc: 'fete', rouge: 'rouge' }
export const themeAutomatique = (couleur) => THEME_SELON_COULEUR[couleur] ?? 'classique'
export const themeParId = (id) => THEMES.find((t) => t.id === id) ?? THEMES[0]

// Couleurs utilisées pour dessiner (le thème + les couleurs fixes)
export function palette(theme) {
  return { texte: '#1b1b1b', doux: '#555b6e', lien: '#1d4fa3', blanc: '#ffffff', ...theme.couleurs }
}

// ---------- Bordures ----------
export const BORDURES = [
  { id: 'pointilles', libelle: 'Pointillés' },
  { id: 'filet', libelle: 'Filet simple' },
  { id: 'double', libelle: 'Double filet' },
  { id: 'frise', libelle: 'Frise' },
  { id: 'coins', libelle: 'Coins ornés' },
]

// ---------- Motifs dessinés ----------
const n = (x) => Math.round(x * 10) / 10

function etoile(cx, cy, rExt, rInt, branches = 5) {
  const points = []
  for (let i = 0; i < branches * 2; i++) {
    const r = i % 2 ? rInt : rExt
    const a = -Math.PI / 2 + (i * Math.PI) / branches
    points.push(`${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`)
  }
  return `M${points.join(' L')} Z`
}

// Cercle plein (sens horaire) ou trou (sens inverse)
const cercle = (cx, cy, r, trou = false) =>
  `M${n(cx - r)} ${cy} A${r} ${r} 0 1 ${trou ? 0 : 1} ${n(cx + r)} ${cy} A${r} ${r} 0 1 ${trou ? 0 : 1} ${n(cx - r)} ${cy} Z`

function rayons(cx, cy, rInt, rExt, nombre) {
  const chemins = []
  for (let i = 0; i < nombre; i++) {
    const a = (i * 2 * Math.PI) / nombre
    const d = Math.PI / nombre / 2.2
    const p = (r, ang) => `${n(cx + r * Math.cos(ang))} ${n(cy + r * Math.sin(ang))}`
    chemins.push(`M${p(rInt, a - d)} L${p(rExt, a)} L${p(rInt, a + d)} Z`)
  }
  return chemins.join(' ')
}

export const MOTIFS = [
  { id: 'etoile', libelle: 'Étoile', fetes: ['Noël', 'Épiphanie', 'Avent'], chemin: etoile(50, 52, 46, 19) },
  {
    id: 'creche', libelle: 'Crèche', fetes: ['Noël'],
    chemin: [
      'M8 46 L50 14 L92 46 L86 52 L50 25 L14 52 Z',
      'M20 48 H27 V93 H20 Z', 'M73 48 H80 V93 H73 Z',
      'M32 70 H68 L61 84 H39 Z',
      'M38 84 H43 L39 94 H34 Z', 'M57 84 H62 L66 94 H61 Z',
      cercle(50, 63, 6),
      etoile(50, 5, 6, 2.5),
    ].join(' '),
  },
  { id: 'croix', libelle: 'Croix', fetes: ['Pâques', 'Carême', 'Funérailles'], chemin: 'M44 6 H56 V28 H80 V40 H56 V94 H44 V40 H20 V28 H44 Z' },
  {
    id: 'croix-gloire', libelle: 'Croix glorieuse', fetes: ['Pâques'],
    chemin: `M46 14 H54 V34 H72 V42 H54 V86 H46 V42 H28 V34 H46 Z ${rayons(50, 38, 30, 47, 16)}`,
  },
  {
    id: 'lys', libelle: 'Lys', fetes: ['Pâques', 'Marie'],
    chemin: [
      'M50 4 C61 20 63 40 50 60 C37 40 39 20 50 4 Z',
      'M46 58 C29 56 13 41 16 21 C27 35 37 45 46 50 Z',
      'M54 58 C71 56 87 41 84 21 C73 35 63 45 54 50 Z',
      'M28 60 H72 V68 H28 Z',
      'M45 68 C42 80 35 88 25 93 H40 C46 88 48 80 50 72 C52 80 54 88 60 93 H75 C65 88 58 80 55 68 Z',
    ].join(' '),
  },
  {
    id: 'colombe', libelle: 'Colombe', fetes: ['Pentecôte', 'Baptême'],
    chemin: [
      'M6 58 C22 44 44 44 58 50 L72 33 C77 27 84 28 88 33 L96 35 L88 39 C86 51 77 61 62 65 C51 69 38 69 28 64 L8 76 L15 62 Z',
      'M38 52 C40 31 52 13 74 6 C66 22 63 37 58 50 Z',
    ].join(' '),
  },
  {
    id: 'bougie', libelle: 'Bougie', fetes: ['Avent', 'Pâques', 'Funérailles'],
    chemin: [
      'M50 4 C59 17 63 26 59 33 C56 38 44 38 41 33 C37 26 41 17 50 4 Z',
      'M38 42 H62 V90 H38 Z',
      'M26 90 H74 V97 H26 Z',
    ].join(' '),
  },
  {
    id: 'alliances', libelle: 'Alliances', fetes: ['Mariage'],
    chemin: [cercle(36, 56, 26), cercle(36, 56, 19, true), cercle(64, 56, 26), cercle(64, 56, 19, true), etoile(50, 14, 9, 3.5, 4)].join(' '),
  },
  { id: 'coeur', libelle: 'Cœur', fetes: ['Mariage'], chemin: 'M50 90 C20 67 4 47 14 28 C23 12 43 14 50 30 C57 14 77 12 86 28 C96 47 80 67 50 90 Z' },
  {
    id: 'calice', libelle: 'Calice', fetes: ['Communion', 'Jeudi saint'],
    chemin: [
      cercle(50, 13, 10),
      'M28 28 H72 C72 48 63 58 55 61 V76 C55 81 64 83 70 88 H30 C36 83 45 81 45 76 V61 C37 58 28 48 28 28 Z',
      'M24 88 H76 V95 H24 Z',
    ].join(' '),
  },
  {
    id: 'rameau', libelle: 'Rameau', fetes: ['Rameaux', 'Temps ordinaire'],
    chemin: [
      'M16 95 C34 73 58 44 91 13 L88 10 C55 40 30 70 12 92 Z',
      'M34 70 C22 66 14 56 14 44 C26 48 34 58 34 70 Z',
      'M36 66 C47 66 57 60 62 50 C50 49 40 55 36 66 Z',
      'M52 50 C41 47 34 38 34 26 C46 30 52 39 52 50 Z',
      'M54 47 C65 47 74 41 78 32 C67 30 58 36 54 47 Z',
      'M70 30 C62 26 58 18 60 8 C68 13 71 21 70 30 Z',
    ].join(' '),
  },
  { id: 'soleil', libelle: 'Soleil de gloire', fetes: ['Pâques', 'Fête-Dieu'], chemin: `${cercle(50, 50, 18)} ${rayons(50, 50, 24, 48, 18)}` },
  { id: 'losange', libelle: 'Losange', fetes: ['Décor'], chemin: `M50 6 L94 50 L50 94 L6 50 Z M50 26 L26 50 L50 74 L74 50 Z` },
  { id: 'fleuron', libelle: 'Fleuron', fetes: ['Décor'], chemin: `${etoile(50, 50, 48, 14, 4)} ${cercle(50, 50, 8, true)}` },
]

export const motifParId = (id) => MOTIFS.find((m) => m.id === id)

export const FETES = ['Noël', 'Épiphanie', 'Avent', 'Carême', 'Rameaux', 'Pâques', 'Pentecôte', 'Marie', 'Mariage', 'Baptême', 'Communion', 'Funérailles', 'Temps ordinaire', 'Décor']

// Pastille ronde (fond blanc sous les motifs des coins)
export const DISQUE = cercle(50, 50, 50)
