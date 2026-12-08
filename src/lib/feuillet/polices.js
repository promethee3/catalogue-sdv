// Polices du feuillet : les mêmes fichiers servent à mesurer le texte,
// à dessiner l'aperçu à l'écran et à fabriquer le PDF.
import { PDFDocument } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'

export const POLICES = {
  texte: { fichier: 'texte.woff', famille: 'SDV Feuillet Texte' },
  gras: { fichier: 'gras.woff', famille: 'SDV Feuillet Gras' },
  italique: { fichier: 'italique.woff', famille: 'SDV Feuillet Italique' },
  titre: { fichier: 'titre.woff', famille: 'SDV Feuillet Titre' },
}

let chargement = null

// Charge une seule fois les fichiers de polices et prépare la mesure du texte
export function chargerPolices() {
  chargement ??= (async () => {
    const base = `${import.meta.env.BASE_URL}polices/`
    const octets = {}
    await Promise.all(
      Object.entries(POLICES).map(async ([cle, p]) => {
        const reponse = await fetch(base + p.fichier)
        if (!reponse.ok) throw new Error(`Police introuvable : ${p.fichier}`)
        octets[cle] = new Uint8Array(await reponse.arrayBuffer())
      })
    )

    // Polices pour l'aperçu à l'écran
    await Promise.all(
      Object.entries(POLICES).map(async ([cle, p]) => {
        const face = new FontFace(p.famille, octets[cle].slice().buffer)
        await face.load()
        document.fonts.add(face)
      })
    )

    // Polices pour la mesure (document PDF de travail, jamais enregistré)
    const doc = await PDFDocument.create()
    doc.registerFontkit(fontkit)
    const polices = {}
    for (const cle of Object.keys(POLICES)) polices[cle] = await doc.embedFont(octets[cle], { subset: true })

    const cache = new Map()
    const largeur = (police, texte, taille) => {
      const cleCache = police + '\u0000' + texte
      let l = cache.get(cleCache)
      if (l === undefined) {
        l = polices[police].widthOfTextAtSize(texte, 1000) / 1000
        cache.set(cleCache, l)
      }
      return l * taille
    }
    return { octets, largeur }
  })()
  chargement.catch(() => (chargement = null))
  return chargement
}
