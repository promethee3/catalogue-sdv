// Met un texte sous une forme comparable : minuscules, sans accents,
// apostrophes et ligatures unifiées (« Eléison » → « eleison », « cœur » → « coeur »).
export function normaliser(texte) {
  return (texte ?? '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`´]/g, "'")
}

// Première lettre servant au regroupement alphabétique (« Ô Seigneur » → « O »)
export function lettreInitiale(titre) {
  const lettre = normaliser(titre).replace(/[^a-z0-9]/g, '').charAt(0)
  if (!lettre) return '#'
  return /[0-9]/.test(lettre) ? '#' : lettre.toUpperCase()
}

// Tri alphabétique à la française (accents et majuscules ignorés)
export const comparerTitres = (a, b) =>
  a.localeCompare(b, 'fr', { sensitivity: 'base', ignorePunctuation: true })
