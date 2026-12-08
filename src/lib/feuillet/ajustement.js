// « Ajuster automatiquement » :
// 1. réduire un peu le texte et les espacements (sans passer sous la taille minimale) ;
// 2. si ça ne suffit pas, passer en « refrain seul » les chants connus de l'assemblée ;
// 3. la personne vérifie le résultat dans l'aperçu.
import { TAILLE_DEFAUT, parolesDuChant, reglagesFeuillet } from './contenu.js'
import { mettreEnPageChants } from './mise-en-page.js'

const PAS = 0.25

function plusGrandeTailleQuiTient(c, ctx) {
  for (let t = TAILLE_DEFAUT; t >= ctx.min - 0.001; t -= PAS) {
    if (mettreEnPageChants(c, ctx, t).lignesEnTrop === 0) return t
  }
  return null
}

export function ajusterAutomatiquement(celebration, ctx) {
  const c = JSON.parse(JSON.stringify(celebration))
  c.feuillet = { ...reglagesFeuillet(c.feuillet) }
  const passesEnRefrain = []

  let taille = plusGrandeTailleQuiTient(c, ctx)
  if (taille === null) {
    // Chants connus de l'assemblée, du plus long au plus court
    const candidats = []
    c.moments.forEach((m, mi) => {
      if (m.mode !== 'chants') return
      m.chants.forEach((entree, ci) => {
        const chant = ctx.chantParId.get(entree.chant_id)
        if (!chant?.connu_assemblee) return
        if (!['complet', 'choix', undefined].includes(entree.niveau)) return
        const blocs = parolesDuChant(entree, chant)
        if (!blocs.some((b) => b.type === 'refrain')) return
        const gain = blocs.filter((b) => b.type !== 'refrain').reduce((n, b) => n + b.texte.length, 0)
        if (gain > 0) candidats.push({ mi, ci, gain, titre: chant.titre })
      })
    })
    candidats.sort((a, b) => b.gain - a.gain)
    for (const x of candidats) {
      c.moments[x.mi].chants[x.ci].niveau = 'refrain'
      passesEnRefrain.push(x)
      taille = plusGrandeTailleQuiTient(c, ctx)
      if (taille !== null) break
    }
  }

  const tient = taille !== null
  return {
    tient,
    taille: tient ? taille : ctx.min,
    passesEnRefrain,
    lignesEnTrop: tient ? 0 : mettreEnPageChants(c, ctx, ctx.min).lignesEnTrop,
  }
}
