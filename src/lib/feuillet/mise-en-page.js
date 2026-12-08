// Mise en page du livret : calcule la place exacte de chaque ligne et de chaque décor.
// Le résultat (une liste d'éléments à dessiner par page) sert à la fois
// à l'aperçu à l'écran et au PDF : les deux sont donc identiques.
// Les couleurs sont notées par leur rôle (« titre », « cadre »…) et choisies par le thème.
import {
  FORMATS, TAILLE_DEFAUT, reglagesFeuillet, runsEnrichis, paragraphesChants, textesPage4, titreDuJour, sousTitreDuJour,
} from './contenu.js'
import { DISQUE, motifParId, palette, themeAutomatique, themeParId } from './apparence.js'

const MARGE = 20 // entre le bord du papier (ou le pli) et le cadre
const RETRAIT = 10 // entre le cadre et le texte
const HAUTEUR_LOGO = 78
const TAILLE_IMAGE_TITRE = 26

// Plus le texte est petit, plus les espacements se resserrent
function serrage(taille, min) {
  if (taille >= TAILLE_DEFAUT) return 0
  return Math.min(1, (TAILLE_DEFAUT - taille) / Math.max(0.5, TAILLE_DEFAUT - min))
}
const interligne = (s) => 1.22 - 0.1 * s
const facteurEspaces = (s) => 1 - 0.55 * s

// ---------- Découpage d'un paragraphe en lignes ----------
function couper(para, largeurMax, taille, largeur) {
  const lignes = []
  let jetons = []
  let largeurLigne = 0
  let aDesMots = false

  const terminer = (forcee) => {
    while (jetons.length && jetons[jetons.length - 1].espace) largeurLigne -= jetons.pop().l
    if (jetons.length || forcee) lignes.push(fusionner(jetons, largeurLigne))
    jetons = []
    largeurLigne = 0
    aDesMots = false
  }

  for (const run of para.runs) {
    for (const morceau of (run.texte ?? '').split(/(\n| +)/)) {
      if (!morceau) continue
      if (morceau === '\n') {
        terminer(true)
        continue
      }
      const espace = morceau.trim() === ''
      if (espace && !aDesMots) continue
      const l = largeur(run.police, morceau, taille)
      if (!espace && aDesMots && largeurLigne + l > largeurMax) terminer(false)
      jetons.push({ texte: morceau, run, l, espace })
      largeurLigne += l
      if (!espace) aDesMots = true
    }
  }
  terminer(false)
  return lignes
}

// Regroupe les mots consécutifs de même style en un seul morceau à dessiner
function fusionner(jetons, largeurTotale) {
  const segments = []
  let x = 0
  for (const j of jetons) {
    const dernier = segments[segments.length - 1]
    if (dernier && dernier.run === j.run) {
      dernier.texte += j.texte
      dernier.l += j.l
    } else {
      segments.push({ texte: j.texte, run: j.run, x, l: j.l })
    }
    x += j.l
  }
  return { segments, largeur: largeurTotale }
}

// Ajoute les éléments à dessiner pour une ligne
function dessinerLigne(ops, ligne, x, haut, hauteurLigne, taille, alignement, largeurCol) {
  const dx = alignement === 'centre' ? (largeurCol - ligne.largeur) / 2 : 0
  const base = haut + (hauteurLigne - taille) / 2 + taille * 0.8
  for (const s of ligne.segments) {
    const texte = s.texte.replace(/ +$/, '')
    const lTexte = s.texte === texte ? s.l : s.l - (s.l * (s.texte.length - texte.length)) / s.texte.length
    if (!texte) continue
    const couleur = s.run.couleur ?? 'texte'
    ops.push({ type: 'texte', x: x + dx + s.x, y: base, texte, police: s.run.police, taille, couleur })
    if (s.run.souligne) {
      ops.push({
        type: 'ligne', x1: x + dx + s.x, y1: base + taille * 0.13, x2: x + dx + s.x + lTexte, y2: base + taille * 0.13,
        epaisseur: Math.max(0.5, taille * 0.06), couleur,
      })
    }
    if (s.run.lien) ops.push({ type: 'lien', x: x + dx + s.x, y: haut, l: lTexte, h: hauteurLigne, url: s.run.lien })
  }
}

// ---------- Images et motifs ----------
// Place une image (ou un motif dessiné) au centre d'une boîte, sans la déformer
function placerImage(ops, ref, x, y, l, h, images) {
  if (!ref || l <= 0 || h <= 0) return false
  if (ref.startsWith('motif:')) {
    const motif = motifParId(ref.slice(6))
    if (!motif) return false
    const t = Math.min(l, h)
    ops.push({ type: 'forme', chemin: motif.chemin, x: x + (l - t) / 2, y: y + (h - t) / 2, taille: t, couleur: 'motif' })
    return true
  }
  const image = ref === 'logo' ? images?.get('logo') : images?.get(ref.replace(/^image:/, ''))
  if (!image) return false
  const echelle = Math.min(l / image.largeur, h / image.hauteur)
  const li = image.largeur * echelle
  const hi = image.hauteur * echelle
  ops.push({ type: 'image', ref, x: x + (l - li) / 2, y: y + (h - hi) / 2, l: li, h: hi })
  return true
}

// Petit motif posé sur un coin du cadre, sur une pastille blanche
function ornementCoin(ops, motifId, cx, cy, taille) {
  const motif = motifParId(motifId)
  if (!motif) return
  const fond = taille + 4
  ops.push({ type: 'forme', chemin: DISQUE, x: cx - fond / 2, y: cy - fond / 2, taille: fond, couleur: 'blanc' })
  ops.push({ type: 'forme', chemin: motif.chemin, x: cx - taille / 2, y: cy - taille / 2, taille, couleur: 'cadre' })
}

// ---------- Cadre de chaque page, selon la bordure choisie ----------
function cadre(ops, largeurPage, hauteur, haut, reglages) {
  const x = MARGE
  const y = haut
  const l = largeurPage - 2 * MARGE
  const h = hauteur - MARGE - haut
  const rect = (dx, epaisseur, pointilles = false) =>
    ops.push({ type: 'rect', x: x + dx, y: y + dx, l: l - 2 * dx, h: h - 2 * dx, epaisseur, couleur: 'cadre', pointilles })
  const coins = [[x, y], [x + l, y], [x, y + h], [x + l, y + h]]

  switch (reglages.bordure) {
    case 'filet':
      rect(0, 0.8)
      break
    case 'double':
      rect(0, 1.4)
      rect(3, 0.5)
      break
    case 'frise': {
      rect(0, 0.5)
      const losange = motifParId('losange').chemin
      const pas = 17
      const t = 5.5
      const poser = (cx, cy) => ops.push({ type: 'forme', chemin: losange, x: cx - t / 2, y: cy - t / 2, taille: t, couleur: 'cadre' })
      const nx = Math.max(1, Math.round(l / pas))
      const ny = Math.max(1, Math.round(h / pas))
      for (let i = 0; i <= nx; i++) {
        poser(x + (i * l) / nx, y)
        poser(x + (i * l) / nx, y + h)
      }
      for (let j = 1; j < ny; j++) {
        poser(x, y + (j * h) / ny)
        poser(x + l, y + (j * h) / ny)
      }
      break
    }
    case 'coins':
      rect(0, 0.6)
      for (const [cx, cy] of coins) ornementCoin(ops, 'fleuron', cx, cy, 15)
      break
    default:
      rect(0, 0.9, true)
  }
  if (reglages.coins && reglages.bordure !== 'coins') {
    for (const [cx, cy] of coins) ornementCoin(ops, reglages.coins, cx, cy, 13)
  }
}

function colonne(largeurPage, hauteur, haut) {
  return {
    x: MARGE + RETRAIT,
    y: haut + RETRAIT,
    l: largeurPage - 2 * (MARGE + RETRAIT),
    h: hauteur - MARGE - RETRAIT - (haut + RETRAIT),
    utilise: 0,
    ops: [],
  }
}

// ---------- Écoulement des paragraphes dans les colonnes ----------
function couler(paras, colonnes, { taille, min, largeur }) {
  const s = serrage(taille, min)
  const il = interligne(s)
  const ligneBase = taille * il
  const fe = facteurEspaces(s)

  const prepares = paras.map((p) => {
    const t = taille * (p.taille ?? 1)
    return { p, t, lh: t * il, lignes: couper(p, colonnes[0].l, t, largeur), espace: (p.espaceAvant ?? 0) * ligneBase * fe }
  })

  let ci = 0
  let cur = 0
  let debordement = 0
  const suivant = () => {
    colonnes[ci].utilise = Math.max(colonnes[ci].utilise, cur)
    ci += 1
    cur = 0
  }

  prepares.forEach((x, i) => {
    if (!x.lignes.length) return
    if (ci >= colonnes.length) {
      debordement += x.espace + x.lignes.length * x.lh
      return
    }
    let esp = cur > 0 ? x.espace : 0
    let aGarder = x.lignes.length * x.lh
    const apres = prepares.slice(i + 1).find((y) => y.lignes.length)
    if (x.p.garderAvecSuivant && apres) aGarder += apres.espace + apres.lh * Math.min(2, apres.lignes.length)
    const col = colonnes[ci]
    if ((x.p.insecable || x.p.garderAvecSuivant) && cur > 0 && cur + esp + aGarder > col.h + 0.01 && aGarder <= col.h) {
      suivant()
      esp = 0
    }
    cur += esp
    for (const ligne of x.lignes) {
      if (ci < colonnes.length && cur + x.lh > colonnes[ci].h + 0.01) suivant()
      if (ci >= colonnes.length) {
        debordement += x.lh
        continue
      }
      const c = colonnes[ci]
      dessinerLigne(c.ops, ligne, c.x, c.y + cur, x.lh, x.t, x.p.alignement, c.l)
      cur += x.lh
    }
  })
  if (ci < colonnes.length) colonnes[ci].utilise = Math.max(colonnes[ci].utilise, cur)
  return { lignesEnTrop: Math.max(0, Math.ceil(debordement / ligneBase - 0.05)) }
}

// ---------- Pages 1 à 3 ----------
export function mettreEnPageChants(c, { chantParId, logo, largeur, min, images }, taille) {
  const reglages = reglagesFeuillet(c.feuillet)
  const format = FORMATS[reglages.format]
  const L = format.largeur / 2
  const H = format.hauteur
  const pages = [1, 2, 3].map((numero) => ({ numero, ops: [] }))

  // En-tête de la page 1 : logo, nom du jour (avec l'image de fête de chaque côté), date
  const p1 = pages[0].ops
  let y = MARGE - 4
  if (logo) {
    const h = HAUTEUR_LOGO
    const l = Math.min(L - 2 * MARGE, (logo.largeur / logo.hauteur) * h)
    p1.push({ type: 'image', ref: 'logo', x: (L - l) / 2, y, l, h })
    y += h + 4
  }
  const avecImageTitre = !!(reglages.image && reglages.image_titre)
  const reserve = avecImageTitre ? 2 * (TAILLE_IMAGE_TITRE + 10) : 0
  const largeurTitre = L - 2 * MARGE - reserve
  const lignesTitre = couper({ runs: [{ texte: titreDuJour(c), police: 'titre', couleur: 'titre' }] }, largeurTitre, 15, largeur)
  const hautTitre = y
  for (const ligne of lignesTitre) {
    dessinerLigne(p1, ligne, MARGE + reserve / 2, y, 18, 15, 'centre', largeurTitre)
    y += 18
  }
  if (avecImageTitre && lignesTitre.length) {
    const demi = Math.max(...lignesTitre.map((l) => l.largeur)) / 2
    const t = TAILLE_IMAGE_TITRE
    const yImage = hautTitre + (lignesTitre.length * 18 - t) / 2
    placerImage(p1, reglages.image, L / 2 - demi - 10 - t, yImage, t, t, images)
    placerImage(p1, reglages.image, L / 2 + demi + 10, yImage, t, t, images)
  }
  const sousTitre = sousTitreDuJour(c)
  if (sousTitre) {
    const lt = L - 2 * MARGE
    for (const ligne of couper({ runs: [{ texte: sousTitre, police: 'italique', couleur: 'doux' }] }, lt, 9.5, largeur)) {
      dessinerLigne(p1, ligne, MARGE, y, 12.5, 9.5, 'centre', lt)
      y += 12.5
    }
  }
  y += 6

  cadre(p1, L, H, y, reglages)
  cadre(pages[1].ops, L, H, MARGE, reglages)
  cadre(pages[2].ops, L, H, MARGE, reglages)
  const colonnes = [colonne(L, H, y), colonne(L, H, MARGE), colonne(L, H, MARGE)]

  const { lignesEnTrop } = couler(paragraphesChants(c, chantParId), colonnes, { taille, min, largeur })
  colonnes.forEach((col, i) => {
    pages[i].ops.push(...col.ops)
    pages[i].remplissage = col.utilise / col.h
    // Décor dans l'espace resté vide en bas de la colonne
    const libre = col.h - col.utilise
    if (reglages.image && reglages.image_vides && libre >= 48) {
      const h = Math.min(libre - 14, 90)
      placerImage(pages[i].ops, reglages.image, col.x + col.l * 0.2, col.y + col.utilise + (libre - h) / 2, col.l * 0.6, h, images)
    }
  })
  return { largeurPage: L, hauteur: H, pages, lignesEnTrop, taille }
}

// ---------- Page 4 : prière, message de fin, contacts ----------
function essayerPage4(textes, reglages, { largeur, min, images }, L, H, taille) {
  const ops = []
  cadre(ops, L, H, MARGE, reglages)
  const col = colonne(L, H, MARGE)
  const s = serrage(taille, min)
  const il = interligne(s)
  const placer = (para, t, alignement, haut, dessiner = true) => {
    const lignes = couper(para, col.l, t, largeur)
    lignes.forEach((ligne, i) => dessiner && dessinerLigne(ops, ligne, col.x, haut + i * t * il, t * il, t, alignement, col.l))
    return lignes.length * t * il
  }

  // Prière en haut
  let y = col.y
  if (!reglages.masquer_priere && (textes.priereTitre || textes.priereTexte)) {
    if (textes.priereTitre) y += placer({ runs: [{ texte: textes.priereTitre, police: 'gras', souligne: true, couleur: 'moment' }] }, taille, 'gauche', y) + taille * 0.6
    if (textes.priereTexte) y += placer({ runs: runsEnrichis(textes.priereTexte) }, taille, 'gauche', y)
  }

  // Contacts en bas
  const paraContacts = textes.contacts ? { runs: [{ texte: 'Contacts', police: 'gras', couleur: 'moment' }, { texte: '\n' + textes.contacts, police: 'texte' }] } : null
  const hContacts = paraContacts ? placer(paraContacts, taille * 0.95, 'centre', 0, false) : 0
  const basContacts = col.y + col.h - hContacts

  // Image de fête et message de fin, centrés entre les deux
  const tailleMessage = Math.max(taille * 1.45, 13)
  const paraMessage = !reglages.masquer_message && textes.message ? { runs: [{ texte: textes.message, police: 'titre', couleur: 'message' }] } : null
  const hMessage = paraMessage ? placer(paraMessage, tailleMessage, 'centre', 0, false) : 0
  const libre = basContacts - y - hMessage
  const depasse = libre < (paraMessage ? taille : 0) - 0.01

  let hImage = 0
  if (reglages.image && reglages.image_page4) {
    const possible = Math.min(80, libre - 2.5 * taille)
    if (possible >= 30) hImage = possible
  }
  const ecart = hImage ? taille * 0.8 : 0
  const bloc = hImage + ecart + hMessage
  const debut = y + Math.max(taille, (basContacts - y - bloc) / 2)
  if (hImage) placerImage(ops, reglages.image, col.x, debut, col.l, hImage, images)
  if (paraMessage) placer(paraMessage, tailleMessage, 'centre', debut + hImage + ecart)
  if (paraContacts) placer(paraContacts, taille * 0.95, 'centre', Math.max(basContacts, y + hMessage + taille))
  const utilise = y - col.y + hMessage + hContacts
  return { ops, depasse, remplissage: utilise / col.h, lignesEnTrop: depasse ? Math.ceil(-libre / (taille * il)) + 1 : 0 }
}

// La page 4 se resserre d'elle-même si la prière est longue
export function mettreEnPagePage4(c, groupe, ctx) {
  const reglages = reglagesFeuillet(c.feuillet)
  const format = FORMATS[reglages.format]
  const L = format.largeur / 2
  const H = format.hauteur
  const textes = textesPage4(reglages, groupe)
  let resultat
  for (let t = TAILLE_DEFAUT; t >= ctx.min - 0.001; t -= 0.25) {
    resultat = { ...essayerPage4(textes, reglages, ctx, L, H, t), taille: t }
    if (!resultat.depasse) break
  }
  return { numero: 4, ...resultat }
}

// Thème choisi, ou proposé selon la couleur liturgique
export function themeDuFeuillet(c) {
  const reglages = reglagesFeuillet(c.feuillet)
  return themeParId(reglages.theme ?? themeAutomatique(c.couleur))
}

// ---------- Livret complet ----------
export function mettreEnPage(c, groupe, ctx) {
  const reglages = reglagesFeuillet(c.feuillet)
  const chants = mettreEnPageChants(c, ctx, Math.max(ctx.min, reglages.taille))
  const page4 = mettreEnPagePage4(c, groupe, ctx)
  return {
    format: reglages.format,
    largeurPage: chants.largeurPage,
    hauteur: chants.hauteur,
    taille: chants.taille,
    lignesEnTrop: chants.lignesEnTrop,
    palette: palette(themeDuFeuillet(c)),
    pages: [...chants.pages, page4],
  }
}
