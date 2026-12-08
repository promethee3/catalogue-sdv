// Fabrication du PDF, directement dans l'ordre d'impression du livret :
// feuille 1 = page 4 à gauche, page 1 à droite ; feuille 2 = pages 2 et 3.
// Imprimer en recto-verso (retournement sur le bord court), puis plier.
import { PDFDocument, PDFName, PDFString, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { POLICES } from './polices.js'

const ORDRE_IMPRESSION = [
  [4, 1],
  [2, 3],
]

const couleur = (hex) => rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255)

// Charge une image (logo ou image de fête) et la convertit en PNG si besoin (SVG, WebP…)
export const chargerLogo = (url) => chargerImage(url)
export async function chargerImage(url) {
  try {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = url
    await image.decode()
    const reponse = await fetch(url)
    let octets = new Uint8Array(await reponse.arrayBuffer())
    let type = octets[0] === 0x89 && octets[1] === 0x50 ? 'png' : octets[0] === 0xff && octets[1] === 0xd8 ? 'jpg' : null
    if (!type) {
      const toile = document.createElement('canvas')
      toile.width = image.naturalWidth || 600
      toile.height = image.naturalHeight || 400
      toile.getContext('2d').drawImage(image, 0, 0, toile.width, toile.height)
      const blob = await new Promise((ok) => toile.toBlob(ok, 'image/png'))
      octets = new Uint8Array(await blob.arrayBuffer())
      type = 'png'
    }
    return { url, octets, type, largeur: image.naturalWidth || 600, hauteur: image.naturalHeight || 400 }
  } catch {
    return null
  }
}

// images : Map « logo » ou identifiant d'image de fête → { octets, type }
export async function fabriquerPdf(livret, { octetsPolices, images, titre }) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(titre)
  doc.setCreator('Catalogue SDV')
  const polices = {}
  for (const cle of Object.keys(POLICES)) polices[cle] = await doc.embedFont(octetsPolices[cle], { subset: true })

  // Chaque image utilisée n'est intégrée qu'une fois dans le PDF
  const integrees = new Map()
  for (const page of livret.pages) {
    for (const op of page.ops) {
      if (op.type !== 'image') continue
      const cle = op.ref === 'logo' ? 'logo' : op.ref.replace(/^image:/, '')
      if (integrees.has(cle)) continue
      const im = images?.get(cle)
      integrees.set(cle, im?.octets ? await (im.type === 'png' ? doc.embedPng(im.octets) : doc.embedJpg(im.octets)) : null)
    }
  }

  const L = livret.largeurPage
  const H = livret.hauteur
  const teinte = (role) => couleur(livret.palette[role] ?? livret.palette.texte)
  const pageParNumero = new Map(livret.pages.map((p) => [p.numero, p]))

  for (const feuille of ORDRE_IMPRESSION) {
    const page = doc.addPage([L * 2, H])
    feuille.forEach((numero, cote) => {
      const dx = cote * L
      for (const op of pageParNumero.get(numero)?.ops ?? []) {
        if (op.type === 'texte') {
          page.drawText(op.texte, { x: dx + op.x, y: H - op.y, size: op.taille, font: polices[op.police], color: teinte(op.couleur) })
        } else if (op.type === 'ligne') {
          page.drawLine({ start: { x: dx + op.x1, y: H - op.y1 }, end: { x: dx + op.x2, y: H - op.y2 }, thickness: op.epaisseur, color: teinte(op.couleur) })
        } else if (op.type === 'rect') {
          page.drawRectangle({
            x: dx + op.x, y: H - op.y - op.h, width: op.l, height: op.h,
            borderColor: teinte(op.couleur), borderWidth: op.epaisseur,
            ...(op.pointilles ? { borderDashArray: [0.1, 2.6], borderLineCap: 1 } : {}),
          })
        } else if (op.type === 'forme') {
          page.drawSvgPath(op.chemin, { x: dx + op.x, y: H - op.y, scale: op.taille / 100, color: teinte(op.couleur) })
        } else if (op.type === 'image') {
          const im = integrees.get(op.ref === 'logo' ? 'logo' : op.ref.replace(/^image:/, ''))
          if (im) page.drawImage(im, { x: dx + op.x, y: H - op.y - op.h, width: op.l, height: op.h })
        } else if (op.type === 'lien') {
          const annotation = doc.context.obj({
            Type: 'Annot',
            Subtype: 'Link',
            Rect: [dx + op.x, H - op.y - op.h, dx + op.x + op.l, H - op.y],
            Border: [0, 0, 0],
            A: { Type: 'Action', S: 'URI', URI: PDFString.of(op.url) },
          })
          page.node.addAnnot(doc.context.register(annotation))
        }
      }
    })
  }
  doc.catalog.set(PDFName.of('PageLayout'), PDFName.of('SinglePage'))
  return doc.save()
}
