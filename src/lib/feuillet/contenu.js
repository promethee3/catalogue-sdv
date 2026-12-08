// Contenu du feuillet : transforme une célébration en paragraphes à mettre en page,
// ou en texte simple pour WhatsApp.
import { dateLongue } from '../celebrations.js'
import { etiquetteBloc } from '../edition.js'

export const NIVEAUX = [
  { id: 'complet', libelle: 'Complet' },
  { id: 'choix', libelle: 'Couplets choisis' },
  { id: 'refrain', libelle: 'Refrain seul' },
  { id: 'titre', libelle: 'Titre seul' },
]

export const FORMATS = {
  A4: { libelle: 'A4', largeur: 842, hauteur: 595 },
  Letter: { libelle: 'Lettre US', largeur: 792, hauteur: 612 },
}

export const TAILLE_DEFAUT = 10.5

// Réglages du feuillet, avec leurs valeurs par défaut
export function reglagesFeuillet(f = {}) {
  return {
    format: f.format === 'Letter' ? 'Letter' : 'A4',
    version: ['fideles', 'groupe', 'instrumentistes'].includes(f.version) ? f.version : 'fideles',
    taille: typeof f.taille === 'number' ? f.taille : TAILLE_DEFAUT,
    blocs: Array.isArray(f.blocs) ? f.blocs : [],
    priere_titre: f.priere_titre ?? null,
    priere_texte: f.priere_texte ?? null,
    message_fin: f.message_fin ?? null,
    masquer_priere: !!f.masquer_priere,
    masquer_message: !!f.masquer_message,
    // Apparence (étape 6)
    theme: f.theme ?? null, // null = selon le temps liturgique
    bordure: f.bordure ?? 'pointilles',
    image: f.image ?? null, // « motif:etoile » ou « image:<identifiant> »
    image_titre: f.image_titre ?? true,
    image_page4: f.image_page4 ?? true,
    image_vides: f.image_vides ?? false,
    coins: f.coins ?? null,
  }
}

const nettoyer = (t) => (t ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').trim()

// Texte de la page 4 : celui de la célébration s'il a été modifié, sinon celui du groupe
export function textesPage4(reglages, groupe) {
  return {
    priereTitre: nettoyer(reglages.priere_titre ?? groupe?.priere_titre),
    priereTexte: nettoyer(reglages.priere_texte ?? groupe?.priere_texte),
    message: nettoyer(reglages.message_fin ?? groupe?.message_fin),
    contacts: nettoyer(groupe?.contacts),
  }
}

// Paroles d'un chant pour cette célébration (retouchées ou celles du répertoire)
export function parolesDuChant(entree, chant) {
  const blocs = Array.isArray(entree.paroles) ? entree.paroles : chant?.paroles ?? []
  return blocs.filter((b) => nettoyer(b.texte))
}

// Ne garde que les blocs voulus selon le niveau d'affichage
export function blocsSelonNiveau(blocs, entree) {
  const niveau = entree.niveau ?? 'complet'
  if (niveau === 'titre') return []
  if (niveau === 'refrain') {
    const refrains = blocs.filter((b) => b.type === 'refrain')
    return refrains.length ? refrains : blocs.slice(0, 1)
  }
  if (niveau === 'choix') {
    const gardes = new Set(entree.couplets ?? [])
    let n = -1
    return blocs.filter((b) => {
      if (b.type !== 'couplet') return true
      n += 1
      return gardes.has(n)
    })
  }
  return blocs
}

// Texte où **ceci** est en gras
export function runsEnrichis(texte, police = 'texte') {
  return (texte ?? '')
    .split(/\*\*([\s\S]+?)\*\*/)
    .map((morceau, i) => ({ texte: morceau, police: i % 2 ? 'gras' : police }))
    .filter((r) => r.texte)
}
// WhatsApp met en gras avec une seule étoile
const grasWhatsApp = (t) => (t ?? '').replace(/\*\*([\s\S]+?)\*\*/g, '*$1*')

const majuscules = (t) => (t ?? '').toLocaleUpperCase('fr-FR')
const refPsaume = (ref) => (ref ?? '').replace(/^Ps\b\.?/, 'Psaume')

export const titreDuJour = (c) => nettoyer(c.titre) || 'Célébration'

export function sousTitreDuJour(c) {
  const date = c.date ? dateLongue(c.date) : ''
  const morceaux = [c.annee ? `Année ${c.annee}` : '', date.charAt(0).toUpperCase() + date.slice(1)]
  return morceaux.filter(Boolean).join(' — ')
}

export const lecturesDuJour = (c) => (c.lectures ?? []).map((l) => nettoyer(l.ref)).filter(Boolean).join(' ; ')

// Moments présents, chacun avec ce qu'il faut afficher
function elementsDuFeuillet(c, chantParId) {
  const reglages = reglagesFeuillet(c.feuillet)
  const libres = reglages.blocs.filter((b) => nettoyer(b.titre) || nettoyer(b.texte))
  const elements = []
  const ajouterLibres = (apres) => {
    for (const b of libres.filter((x) => (x.apres ?? '') === apres)) elements.push({ type: 'libre', titre: nettoyer(b.titre), texte: nettoyer(b.texte) })
  }
  ajouterLibres('')
  for (const m of c.moments ?? []) {
    if (m.mode === 'mention' || (m.mode === 'chants' && !m.chants?.length && m.mention)) {
      elements.push({ type: 'mention', libelle: m.libelle, mention: m.mention })
    } else if (m.mode === 'psaume') {
      elements.push({ type: 'psaume', libelle: m.libelle, ref: refPsaume(m.psaume?.ref), refrain: nettoyer(m.psaume?.refrain) })
    } else if (m.mode === 'chants') {
      m.chants.forEach((entree, j) => {
        const chant = chantParId.get(entree.chant_id)
        if (!chant) return
        elements.push({
          type: 'chant',
          libelle: m.chants.length > 1 ? `${m.libelle} ${j + 1}` : m.libelle,
          entree,
          chant,
          blocs: parolesDuChant(entree, chant),
        })
      })
    }
    if (m.mode !== 'absent') ajouterLibres(m.rubrique_id)
  }
  return elements
}

// ---------- Paragraphes pour la mise en page ----------
// Un paragraphe = des morceaux de texte (runs) avec leur police.

const entete = (runs) => ({ runs, espaceAvant: 0.55, garderAvecSuivant: true })

function liensDuChant(chant) {
  const liens = [
    ['Écouter', chant.lien_audio],
    ['Vidéo', chant.lien_video],
    ['Partition', chant.lien_partition],
  ].filter(([, url]) => url)
  if (!liens.length) return null
  const runs = []
  liens.forEach(([libelle, url], i) => {
    if (i) runs.push({ texte: '  ·  ', police: 'texte', couleur: 'doux' })
    runs.push({ texte: libelle, police: 'gras', couleur: 'lien', souligne: true, lien: url })
  })
  return { runs, taille: 0.85, espaceAvant: 0.1 }
}

function technique(chant) {
  const ton = chant.tonalite ? `Ton : ${chant.tonalite}${chant.tonalite_alt ? ` (ou ${chant.tonalite_alt})` : ''}` : ''
  const morceaux = [ton, chant.rythme && `Rythme : ${chant.rythme}`, chant.style && `Style : ${chant.style}`, chant.auteur && `Auteur : ${chant.auteur}`].filter(Boolean)
  if (!morceaux.length) return null
  return { runs: [{ texte: morceaux.join('  ·  '), police: 'italique', couleur: 'doux' }], taille: 0.85, espaceAvant: 0.1 }
}

function paragraphesDesBlocs(blocs) {
  return blocs.map((b) => {
    const etiquette = etiquetteBloc(b)
    const refrain = b.type === 'refrain'
    const police = refrain ? 'gras' : 'texte'
    return {
      runs: [...(etiquette ? [{ texte: etiquette + ' ', police }] : []), { texte: nettoyer(b.texte), police }],
      espaceAvant: 0.15,
      insecable: refrain,
    }
  })
}

// Paragraphes des pages 1 à 3 (après l'en-tête de la page 1)
export function paragraphesChants(c, chantParId) {
  const reglages = reglagesFeuillet(c.feuillet)
  const paras = []
  const accueil = nettoyer(c.accueil)
  if (accueil) paras.push({ runs: [{ texte: accueil, police: 'italique' }], alignement: 'centre', espaceAvant: 0 })
  const lectures = lecturesDuJour(c)
  if (lectures) paras.push({ runs: [{ texte: 'Lectures : ', police: 'gras' }, { texte: lectures, police: 'texte' }], espaceAvant: 0.3 })

  for (const el of elementsDuFeuillet(c, chantParId)) {
    if (el.type === 'libre') {
      if (el.titre) paras.push(entete([{ texte: majuscules(el.titre), police: 'gras', souligne: true, couleur: 'moment' }]))
      if (el.texte) paras.push({ runs: runsEnrichis(el.texte), espaceAvant: el.titre ? 0.15 : 0.55 })
    } else if (el.type === 'mention') {
      paras.push({
        runs: [
          { texte: majuscules(el.libelle), police: 'gras', souligne: true, couleur: 'moment' },
          ...(el.mention ? [{ texte: ' : ', police: 'gras', couleur: 'moment' }, { texte: el.mention, police: 'gras', souligne: true, couleur: 'moment' }] : []),
        ],
        espaceAvant: 0.55,
      })
    } else if (el.type === 'psaume') {
      paras.push(entete([
        { texte: majuscules(el.libelle), police: 'gras', souligne: true, couleur: 'moment' },
        ...(el.ref ? [{ texte: ' : ', police: 'gras', couleur: 'moment' }, { texte: majuscules(el.ref), police: 'gras', souligne: true, couleur: 'moment' }] : []),
      ]))
      if (el.refrain) paras.push({ runs: [{ texte: 'R/ ', police: 'gras' }, { texte: el.refrain, police: 'gras' }], espaceAvant: 0.15, insecable: true })
      else paras[paras.length - 1].garderAvecSuivant = false
    } else {
      const titre = { texte: el.chant.titre, police: 'italique' }
      paras.push(entete([{ texte: majuscules(el.libelle), police: 'gras', souligne: true, couleur: 'moment' }, { texte: ' : ', police: 'gras', couleur: 'moment' }, titre]))
      const extras = []
      if (reglages.version !== 'fideles') {
        const l = liensDuChant(el.chant)
        if (l) extras.push(l)
      }
      if (reglages.version === 'instrumentistes') {
        const t = technique(el.chant)
        if (t) extras.push(t)
      }
      const blocs = paragraphesDesBlocs(blocsSelonNiveau(el.blocs, el.entree))
      if (!blocs.length && !extras.length) paras[paras.length - 1].garderAvecSuivant = false
      for (const e of extras) e.garderAvecSuivant = blocs.length > 0
      paras.push(...extras, ...blocs)
    }
  }
  return paras
}

// ---------- Texte simple pour WhatsApp (tous les couplets) ----------
export function texteWhatsApp(c, chantParId, groupe) {
  const lignes = [`*${titreDuJour(c)}*`, sousTitreDuJour(c)]
  const lectures = lecturesDuJour(c)
  if (lectures) lignes.push(`Lectures : ${lectures}`)
  const accueil = nettoyer(c.accueil)
  if (accueil) lignes.push('', `_${accueil}_`)

  for (const el of elementsDuFeuillet(c, chantParId)) {
    lignes.push('')
    if (el.type === 'libre') {
      if (el.titre) lignes.push(`*${majuscules(el.titre)}*`)
      if (el.texte) lignes.push(grasWhatsApp(el.texte))
    } else if (el.type === 'mention') {
      lignes.push(`*${majuscules(el.libelle)}*${el.mention ? ` : ${el.mention}` : ''}`)
    } else if (el.type === 'psaume') {
      lignes.push(`*${majuscules(el.libelle)}*${el.ref ? ` : ${el.ref}` : ''}`)
      if (el.refrain) lignes.push(`*R/ ${el.refrain}*`)
    } else {
      lignes.push(`*${majuscules(el.libelle)}* : _${el.chant.titre}_`)
      for (const b of el.blocs) {
        const etiquette = etiquetteBloc(b)
        const texte = `${etiquette ? etiquette + ' ' : ''}${nettoyer(b.texte)}`
        lignes.push(b.type === 'refrain' ? texte.split('\n').map((l) => `*${l.trim()}*`).join('\n') : texte)
      }
    }
  }

  const p4 = textesPage4(reglagesFeuillet(c.feuillet), groupe)
  if (p4.message) lignes.push('', p4.message)
  return lignes.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
