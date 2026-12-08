<script setup>
import { onMounted, reactive, ref } from 'vue'
import { supabase } from '../lib/supabase.js'
import { groupe, chargerGroupe } from '../lib/groupe.js'
import { FETES, MOTIFS, THEMES } from '../lib/feuillet/apparence.js'

const etat = ref('chargement') // chargement | pret | manquante | erreur
const images = ref([])
const message = ref('')
const messageErreur = ref('')
const envoi = ref(false)
const couleurMotif = THEMES[0].couleurs.motif

const nouvelle = reactive({ fichier: null, apercu: '', nom: '', fetes: [] })
const champFichier = ref(null)

const urlPublique = (chemin) => supabase.storage.from('images').getPublicUrl(chemin).data.publicUrl

async function charger() {
  await chargerGroupe()
  const { data, error } = await supabase.from('images_fete').select('*').order('nom')
  if (error) {
    etat.value = /images_fete/.test(error.message) || error.code === '42P01' || error.code === 'PGRST205' ? 'manquante' : 'erreur'
    return
  }
  images.value = data.map((i) => ({ ...i, url: urlPublique(i.chemin), fetes: [...(i.fetes ?? [])], modifiee: false }))
  etat.value = 'pret'
}
onMounted(charger)

const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']

function choisirFichier(e) {
  messageErreur.value = ''
  const f = e.target.files?.[0]
  if (!f) return
  if (!TYPES.includes(f.type)) {
    messageErreur.value = 'Formats acceptés : PNG, JPEG, WebP ou SVG.'
    return
  }
  if (f.size > 2 * 1024 * 1024) {
    messageErreur.value = 'L’image dépasse 2 Mo. Réduisez-la avant de l’ajouter.'
    return
  }
  nouvelle.fichier = f
  nouvelle.apercu = URL.createObjectURL(f)
  if (!nouvelle.nom) nouvelle.nom = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
}

function dimensions(url) {
  return new Promise((ok) => {
    const im = new Image()
    im.onload = () => ok({ largeur: im.naturalWidth || null, hauteur: im.naturalHeight || null })
    im.onerror = () => ok({ largeur: null, hauteur: null })
    im.src = url
  })
}

function basculer(liste, fete) {
  const i = liste.indexOf(fete)
  i >= 0 ? liste.splice(i, 1) : liste.push(fete)
}

async function ajouter() {
  message.value = ''
  messageErreur.value = ''
  if (!nouvelle.fichier) {
    messageErreur.value = 'Choisissez d’abord une image.'
    return
  }
  if (!nouvelle.nom.trim()) {
    messageErreur.value = 'Donnez un nom à l’image.'
    return
  }
  envoi.value = true
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' }[nouvelle.fichier.type]
  const chemin = `fetes/${crypto.randomUUID()}.${ext}`
  const dims = await dimensions(nouvelle.apercu)
  const envoiFichier = await supabase.storage.from('images').upload(chemin, nouvelle.fichier, { contentType: nouvelle.fichier.type })
  if (envoiFichier.error) {
    envoi.value = false
    messageErreur.value = 'L’envoi de l’image a échoué. Réessayez.'
    return
  }
  const { error } = await supabase.from('images_fete').insert({
    groupe_id: groupe.donnees.id,
    nom: nouvelle.nom.trim(),
    chemin,
    fetes: nouvelle.fetes,
    ...dims,
  })
  envoi.value = false
  if (error) {
    await supabase.storage.from('images').remove([chemin])
    messageErreur.value = 'L’enregistrement a échoué. Réessayez.'
    return
  }
  message.value = `L’image « ${nouvelle.nom.trim()} » est ajoutée à la bibliothèque.`
  Object.assign(nouvelle, { fichier: null, apercu: '', nom: '', fetes: [] })
  if (champFichier.value) champFichier.value.value = ''
  await charger()
}

async function enregistrer(i) {
  message.value = ''
  messageErreur.value = ''
  if (!i.nom.trim()) {
    messageErreur.value = 'Le nom de l’image est obligatoire.'
    return
  }
  const { error } = await supabase.from('images_fete').update({ nom: i.nom.trim(), fetes: i.fetes }).eq('id', i.id)
  if (error) {
    messageErreur.value = 'L’enregistrement a échoué.'
    return
  }
  i.modifiee = false
  message.value = `« ${i.nom.trim()} » est enregistrée.`
}

async function supprimer(i) {
  if (!confirm(`Supprimer l’image « ${i.nom} » ?\nLes feuillets qui l’utilisent ne l’afficheront plus.`)) return
  const { error } = await supabase.from('images_fete').delete().eq('id', i.id)
  if (error) {
    messageErreur.value = 'La suppression a échoué.'
    return
  }
  await supabase.storage.from('images').remove([i.chemin])
  await charger()
}
</script>

<template>
  <section class="conteneur page etroit">
    <h1 class="page-titre">Images de fête</h1>
    <p class="page-sous-titre">Les petites images qui décorent les feuillets (Noël, Pâques, mariage…).</p>

    <div v-if="message" class="message-succes">{{ message }}</div>
    <div v-if="messageErreur" class="message-erreur">{{ messageErreur }}</div>

    <p v-if="etat === 'chargement'" class="message-info">Chargement…</p>
    <div v-else-if="etat === 'manquante'" class="message-erreur">
      La bibliothèque n’est pas encore prête : exécutez le script <strong>09-images-fete.sql</strong> dans Supabase, puis rechargez la page.
    </div>
    <p v-else-if="etat === 'erreur'" class="message-erreur">Impossible de charger les images.</p>

    <template v-else>
      <form class="carte ajout" @submit.prevent="ajouter">
        <h2>Ajouter une image</h2>
        <p class="aide">
          Utilisez seulement des images <strong>libres de droits</strong> ou créées par le groupe.
          Les dessins simples sur fond blanc ou transparent passent le mieux à la photocopie. PNG, JPEG, WebP ou SVG, 2 Mo au plus.
        </p>
        <div class="ajout-grille">
          <label class="depot" :class="{ rempli: nouvelle.apercu }">
            <img v-if="nouvelle.apercu" :src="nouvelle.apercu" alt="Aperçu de l’image choisie" />
            <span v-else><Icone nom="dossier" /> Choisir une image</span>
            <input ref="champFichier" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" @change="choisirFichier" />
          </label>
          <div>
            <div class="champ">
              <label for="nom">Nom</label>
              <input id="nom" v-model="nouvelle.nom" type="text" placeholder="Ex. : Étoile de Noël" />
            </div>
            <span class="label">Fêtes</span>
            <div class="fetes">
              <button v-for="f in FETES" :key="f" type="button" :class="{ actif: nouvelle.fetes.includes(f) }" @click="basculer(nouvelle.fetes, f)">{{ f }}</button>
            </div>
          </div>
        </div>
        <div class="actions">
          <button type="submit" class="bouton bouton-or" :disabled="envoi">{{ envoi ? 'Envoi…' : 'Ajouter à la bibliothèque' }}</button>
        </div>
      </form>

      <h2 class="section">Images du groupe</h2>
      <p v-if="!images.length" class="vide">Aucune image pour l’instant.</p>
      <ul class="liste">
        <li v-for="i in images" :key="i.id" class="carte image">
          <div class="vignette"><img :src="i.url" :alt="i.nom" loading="lazy" /></div>
          <div class="infos">
            <input v-model="i.nom" type="text" class="nom" :aria-label="`Nom de ${i.nom}`" @input="i.modifiee = true" />
            <div class="fetes">
              <button v-for="f in FETES" :key="f" type="button" :class="{ actif: i.fetes.includes(f) }" @click="basculer(i.fetes, f); i.modifiee = true">{{ f }}</button>
            </div>
            <div class="actions-ligne">
              <button class="bouton bouton-or bouton-petit" :disabled="!i.modifiee" @click="enregistrer(i)">Enregistrer</button>
              <button class="bouton bouton-danger bouton-petit" @click="supprimer(i)">Supprimer</button>
            </div>
          </div>
        </li>
      </ul>

      <h2 class="section">Motifs fournis avec le site</h2>
      <p class="aide">Dessinés pour le Catalogue SDV, libres de droits. Ils prennent la couleur du thème du feuillet.</p>
      <ul class="motifs">
        <li v-for="m in MOTIFS" :key="m.id">
          <svg viewBox="0 0 100 100" aria-hidden="true"><path :d="m.chemin" :fill="couleurMotif" /></svg>
          <span>{{ m.libelle }}</span>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.etroit { max-width: 880px; }
.ajout h2 { font-size: 22px; }
.aide { color: var(--texte-doux); font-size: 15px; }
.ajout-grille { display: grid; grid-template-columns: 170px 1fr; gap: 18px; align-items: start; }
.depot {
  aspect-ratio: 1; border: 2px dashed var(--or-clair); border-radius: 14px; display: grid; place-items: center;
  cursor: pointer; color: var(--bleu); font-weight: 600; text-align: center; padding: 10px; background: #fbf9f3; overflow: hidden;
}
.depot.rempli { border-style: solid; background: var(--blanc); }
.depot img { max-width: 100%; max-height: 100%; object-fit: contain; }
.depot input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.label { font-weight: 600; color: var(--bleu-nuit); display: block; margin-bottom: 6px; }
.fetes { display: flex; flex-wrap: wrap; gap: 5px; }
.fetes button {
  border: 1px solid #d6d9e2; background: var(--blanc); border-radius: 99px; padding: 3px 10px;
  font: 14px var(--police-texte); cursor: pointer; color: var(--texte-doux);
}
.fetes button.actif { background: var(--or-clair); border-color: var(--or); color: var(--bleu-nuit); font-weight: 600; }
.actions { display: flex; justify-content: flex-end; margin-top: 14px; }

.section {
  font-size: 15px; font-family: var(--police-texte); text-transform: uppercase; letter-spacing: 0.08em;
  color: var(--or-fonce); margin: 28px 0 10px;
}
.vide { color: var(--texte-doux); font-style: italic; }
.liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.image { display: grid; grid-template-columns: 110px 1fr; gap: 16px; padding: 14px; }
.vignette { aspect-ratio: 1; border-radius: 10px; background: #fbf9f3; display: grid; place-items: center; overflow: hidden; padding: 6px; }
.vignette img { max-width: 100%; max-height: 100%; object-fit: contain; }
.infos { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.nom { font: 600 17px var(--police-texte); color: var(--bleu-nuit); border: 1.5px solid #e1e3ea; border-radius: 8px; padding: 6px 10px; }
.actions-ligne { display: flex; gap: 8px; flex-wrap: wrap; }

.motifs { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 10px; }
.motifs li { background: var(--blanc); border-radius: 12px; padding: 12px 8px; display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 13px; color: var(--texte-doux); box-shadow: 0 2px 10px rgba(15, 31, 75, 0.06); }
.motifs svg { width: 52px; height: 52px; }

@media (max-width: 560px) {
  .ajout-grille { grid-template-columns: 1fr; }
  .depot { max-width: 200px; }
  .image { grid-template-columns: 80px 1fr; }
}
</style>
