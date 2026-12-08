<script setup>
import { onMounted, reactive, ref } from 'vue'
import { supabase } from '../lib/supabase.js'
import { groupe, chargerGroupe, adresseImage } from '../lib/groupe.js'
import { chargerRepertoire } from '../lib/repertoire.js'

const CHAMPS = ['nom', 'contacts', 'priere_titre', 'priere_texte', 'message_fin', 'taille_police_min']

const form = reactive({})
const etat = ref('chargement')
const message = ref('')
const messageErreur = ref('')
const enCours = ref(false)

// Logo
const fichierLogo = ref(null)
const apercuLogo = ref(null)

// Moments de la messe
const rubriques = ref([])
const nouvelleRubrique = ref('')

async function chargerRubriques() {
  const { data } = await supabase.from('rubriques').select('id, libelle, ordre, actif').order('ordre')
  rubriques.value = (data ?? []).map((r) => ({ ...r, libelleEdite: r.libelle }))
}

onMounted(async () => {
  await Promise.all([chargerGroupe({ forcer: true }), chargerRubriques()])
  if (groupe.etat !== 'pret') {
    etat.value = 'erreur'
    return
  }
  for (const c of CHAMPS) form[c] = groupe.donnees[c] ?? ''
  etat.value = 'pret'
})

function choisirLogo(e) {
  const f = e.target.files?.[0]
  if (!f) return
  if (f.size > 2 * 1024 * 1024) {
    messageErreur.value = 'Image trop lourde : 2 Mo au maximum.'
    e.target.value = ''
    return
  }
  fichierLogo.value = f
  apercuLogo.value = URL.createObjectURL(f)
}

async function enregistrer() {
  message.value = ''
  messageErreur.value = ''
  if (!String(form.nom).trim()) {
    messageErreur.value = 'Le nom du groupe est obligatoire.'
    return
  }
  const taille = Number(form.taille_police_min)
  if (!(taille >= 6 && taille <= 14)) {
    messageErreur.value = 'La taille de police minimale doit être comprise entre 6 et 14.'
    return
  }
  enCours.value = true
  const maj = {}
  for (const c of CHAMPS) maj[c] = typeof form[c] === 'string' ? form[c].trim() || null : form[c]
  maj.nom = form.nom.trim()
  maj.taille_police_min = taille

  if (fichierLogo.value) {
    const ext = (fichierLogo.value.name.split('.').pop() || 'png').toLowerCase()
    const chemin = `logos/logo-${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('images').upload(chemin, fichierLogo.value, {
      contentType: fichierLogo.value.type,
      upsert: false,
    })
    if (error) {
      enCours.value = false
      messageErreur.value = 'L’envoi du logo a échoué.'
      return
    }
    maj.logo_url = supabase.storage.from('images').getPublicUrl(chemin).data.publicUrl
  }

  const { error } = await supabase.from('groupes').update(maj).eq('id', groupe.donnees.id)
  enCours.value = false
  if (error) {
    messageErreur.value = 'L’enregistrement a échoué.'
    return
  }
  fichierLogo.value = null
  apercuLogo.value = null
  await chargerGroupe({ forcer: true })
  message.value = 'Les réglages ont été enregistrés.'
}

// ----- Moments de la messe -----
async function majRubrique(r, champs) {
  const { error } = await supabase.from('rubriques').update(champs).eq('id', r.id)
  if (error) messageErreur.value = 'La modification du moment a échoué (nom déjà utilisé ?).'
  await chargerRubriques()
  await chargerRepertoire({ forcer: true })
}

async function renommer(r) {
  const nom = r.libelleEdite.trim()
  if (!nom || nom === r.libelle) {
    r.libelleEdite = r.libelle
    return
  }
  await majRubrique(r, { libelle: nom })
}

async function deplacer(i, sens) {
  const a = rubriques.value[i]
  const b = rubriques.value[i + sens]
  if (!a || !b) return
  await supabase.from('rubriques').update({ ordre: b.ordre }).eq('id', a.id)
  await supabase.from('rubriques').update({ ordre: a.ordre }).eq('id', b.id)
  await chargerRubriques()
  await chargerRepertoire({ forcer: true })
}

async function ajouterRubrique() {
  const nom = nouvelleRubrique.value.trim()
  if (!nom) return
  const ordre = Math.max(0, ...rubriques.value.map((r) => r.ordre)) + 10
  const { error } = await supabase.from('rubriques').insert({ groupe_id: groupe.donnees.id, libelle: nom, ordre })
  if (error) {
    messageErreur.value = 'Ce moment existe déjà.'
    return
  }
  nouvelleRubrique.value = ''
  await chargerRubriques()
  await chargerRepertoire({ forcer: true })
}
</script>

<template>
  <section class="conteneur page etroit">
    <h1 class="page-titre">Réglages du groupe</h1>
    <p class="page-sous-titre">Ces informations apparaissent sur le site et sur les feuillets.</p>

    <p v-if="etat === 'chargement'" class="message-info">Chargement…</p>
    <p v-else-if="etat === 'erreur'" class="message-erreur">Impossible de charger les réglages.</p>

    <template v-else>
      <form class="carte" @submit.prevent="enregistrer">
        <h2>Identité</h2>
        <div class="champ">
          <label for="nom">Nom du groupe</label>
          <input id="nom" v-model="form.nom" type="text" />
        </div>

        <div class="champ">
          <span class="etiquette">Logo</span>
          <div class="logo">
            <img :src="apercuLogo || adresseImage(groupe.donnees.logo_url)" alt="Logo actuel" />
            <label class="bouton bouton-clair">
              Choisir une nouvelle image
              <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden @change="choisirLogo" />
            </label>
          </div>
          <p class="aide">PNG, JPEG ou WebP, 2 Mo au maximum. Il sera envoyé en cliquant sur « Enregistrer ».</p>
        </div>

        <h2>Page 4 du feuillet</h2>
        <div class="champ">
          <label for="priere_titre">Titre de la prière</label>
          <input id="priere_titre" v-model="form.priere_titre" type="text" />
        </div>
        <div class="champ">
          <label for="priere_texte">Texte de la prière</label>
          <textarea id="priere_texte" v-model="form.priere_texte" rows="10" />
          <p class="aide">Pour mettre un passage en gras, entourez-le de deux astérisques : **comme ceci**.</p>
        </div>
        <div class="champ">
          <label for="message_fin">Message de fin</label>
          <input id="message_fin" v-model="form.message_fin" type="text" />
        </div>
        <div class="champ">
          <label for="contacts">Contacts de la chorale</label>
          <textarea id="contacts" v-model="form.contacts" rows="3" />
        </div>

        <h2>Feuillet</h2>
        <div class="champ petit">
          <label for="taille">Taille de police minimale (points)</label>
          <input id="taille" v-model="form.taille_police_min" type="number" min="6" max="14" step="0.5" />
          <p class="aide">L’ajustement automatique du feuillet ne descendra jamais en dessous.</p>
        </div>

        <div v-if="message" class="message-succes">{{ message }}</div>
        <div v-if="messageErreur" class="message-erreur">{{ messageErreur }}</div>
        <button type="submit" class="bouton bouton-or" :disabled="enCours">
          {{ enCours ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </form>

      <div class="carte">
        <h2>Moments de la messe</h2>
        <p class="aide-bloc">
          Dans l’ordre de la célébration. Un moment masqué n’est plus proposé, mais les chants qui y sont classés ne sont pas modifiés.
        </p>
        <ul class="rubriques">
          <li v-for="(r, i) in rubriques" :key="r.id" :class="{ masque: !r.actif }">
            <div class="fleches">
              <button type="button" aria-label="Monter" :disabled="i === 0" @click="deplacer(i, -1)">↑</button>
              <button type="button" aria-label="Descendre" :disabled="i === rubriques.length - 1" @click="deplacer(i, 1)">↓</button>
            </div>
            <input v-model="r.libelleEdite" type="text" aria-label="Nom du moment" @blur="renommer(r)" @keydown.enter.prevent="$event.target.blur()" />
            <button type="button" class="bouton bouton-clair bouton-petit" @click="majRubrique(r, { actif: !r.actif })">
              {{ r.actif ? 'Masquer' : 'Afficher' }}
            </button>
          </li>
        </ul>
        <form class="ajout" @submit.prevent="ajouterRubrique">
          <input v-model="nouvelleRubrique" type="text" placeholder="Nouveau moment (ex. Signature)" aria-label="Nouveau moment" />
          <button type="submit" class="bouton bouton-bleu bouton-petit" :disabled="!nouvelleRubrique.trim()">Ajouter</button>
        </form>
      </div>
    </template>
  </section>
</template>

<style scoped>
.etroit { max-width: 760px; }
.carte { margin-bottom: 20px; }
.carte h2 { font-size: 21px; margin-top: 8px; }
.carte h2:not(:first-child) { margin-top: 26px; padding-top: 18px; border-top: 1px solid #ece6d6; }
.etiquette { font-weight: 600; color: var(--bleu-nuit); }
.logo { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.logo img {
  width: 180px; height: 110px; object-fit: contain;
  background: var(--blanc); border: 1px solid #ece6d6; border-radius: 12px; padding: 6px;
}
.petit input { max-width: 120px; }
.aide-bloc { color: var(--texte-doux); font-size: 15px; margin-top: 0; }

.rubriques { list-style: none; margin: 0 0 14px; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.rubriques li { display: flex; align-items: center; gap: 8px; }
.rubriques li.masque input { color: var(--texte-doux); text-decoration: line-through; }
.fleches { display: flex; gap: 2px; }
.fleches button {
  width: 30px; height: 30px; border: 1px solid #d6d9e2; border-radius: 6px;
  background: var(--blanc); cursor: pointer; color: var(--bleu-nuit);
}
.fleches button:disabled { opacity: 0.3; cursor: default; }
.rubriques input, .ajout input {
  flex: 1; min-width: 0; min-height: 38px; padding: 6px 12px;
  border: 1.5px solid #d6d9e2; border-radius: 8px; font: 16px var(--police-texte);
}
.rubriques input:focus, .ajout input:focus { outline: none; border-color: var(--or); }
.ajout { display: flex; gap: 8px; }
</style>
