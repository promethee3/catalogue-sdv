<script setup>
import { onMounted, ref } from 'vue'
import { supabase } from '../lib/supabase.js'
import { repertoire, chargerRepertoire } from '../lib/repertoire.js'
import { groupe, chargerGroupe } from '../lib/groupe.js'
import { TYPES, MENTIONS, MODES, acceptePsaume } from '../lib/celebrations.js'

const etat = ref('chargement')
const modeles = ref([])
const ouvert = ref(null)
const message = ref('')
const messageErreur = ref('')
const enCours = ref(false)

// Version modifiable d'un modèle : un réglage par moment du groupe
function versEdition(m) {
  const reglages = new Map((m.moments ?? []).map((x) => [x.rubrique_id, x]))
  return {
    id: m.id,
    nom: m.nom,
    type: m.type,
    ordre: m.ordre,
    moments: repertoire.rubriques.map((r) => ({
      rubrique_id: r.id,
      libelle: r.libelle,
      mode: reglages.get(r.id)?.mode ?? 'absent',
      mention: reglages.get(r.id)?.mention ?? '',
    })),
  }
}

async function charger() {
  const [{ data, error }] = await Promise.all([
    supabase.from('modeles_celebration').select('id, nom, type, moments, ordre').order('ordre'),
    chargerRepertoire({ forcer: true }),
    chargerGroupe(),
  ])
  if (error) {
    etat.value = 'erreur'
    return
  }
  modeles.value = data.map(versEdition)
  etat.value = 'pret'
}
onMounted(charger)

async function enregistrer(m) {
  message.value = ''
  messageErreur.value = ''
  if (!m.nom.trim()) {
    messageErreur.value = 'Le nom du modèle est obligatoire.'
    return
  }
  enCours.value = true
  const contenu = {
    nom: m.nom.trim(),
    type: m.type,
    moments: m.moments
      .filter((x) => x.mode !== 'absent')
      .map((x) => ({ rubrique_id: x.rubrique_id, mode: x.mode, mention: x.mode === 'mention' ? x.mention : '' })),
  }
  const requete = m.id
    ? supabase.from('modeles_celebration').update(contenu).eq('id', m.id)
    : supabase.from('modeles_celebration').insert({
        ...contenu,
        groupe_id: groupe.donnees.id,
        ordre: Math.max(0, ...modeles.value.map((x) => x.ordre ?? 0)) + 10,
      })
  const { error } = await requete
  enCours.value = false
  if (error) {
    messageErreur.value = /duplicate|unique/i.test(error.message) ? 'Un modèle porte déjà ce nom.' : 'L’enregistrement a échoué.'
    return
  }
  message.value = `Le modèle « ${contenu.nom} » est enregistré.`
  ouvert.value = null
  await charger()
}

function nouveau() {
  const m = versEdition({ nom: '', type: 'dominicale', moments: [] })
  for (const x of m.moments) x.mode = acceptePsaume(x.libelle) ? 'psaume' : 'chants'
  modeles.value.push(m)
  ouvert.value = m
}

async function supprimer(m) {
  if (!m.id) {
    modeles.value = modeles.value.filter((x) => x !== m)
    return
  }
  if (!confirm(`Supprimer le modèle « ${m.nom} » ?\nLes célébrations déjà préparées avec ce modèle ne sont pas touchées.`)) return
  const { error } = await supabase.from('modeles_celebration').delete().eq('id', m.id)
  if (error) {
    messageErreur.value = 'La suppression a échoué.'
    return
  }
  await charger()
}

const resume = (m) => {
  const presents = m.moments.filter((x) => x.mode !== 'absent').length
  return `${presents} moment${presents > 1 ? 's' : ''} sur ${m.moments.length}`
}
</script>

<template>
  <section class="conteneur page etroit">
    <div class="titre-ligne">
      <div>
        <h1 class="page-titre">Modèles de célébration</h1>
        <p class="page-sous-titre">Les moments pré-cochés et leurs mentions habituelles, pour gagner du temps.</p>
      </div>
      <button class="bouton bouton-or" @click="nouveau">+ Nouveau modèle</button>
    </div>

    <div v-if="message" class="message-succes">{{ message }}</div>
    <div v-if="messageErreur" class="message-erreur">{{ messageErreur }}</div>

    <p v-if="etat === 'chargement'" class="message-info">Chargement…</p>
    <p v-else-if="etat === 'erreur'" class="message-erreur">Impossible de charger les modèles.</p>

    <ul v-else class="liste">
      <li v-for="(m, i) in modeles" :key="m.id ?? 'nouveau-' + i" class="carte modele">
        <button class="resume" :aria-expanded="ouvert === m" @click="ouvert = ouvert === m ? null : m">
          <span class="nom">{{ m.nom || 'Nouveau modèle' }}</span>
          <span class="details">{{ TYPES.find((t) => t.id === m.type)?.libelle }} · {{ resume(m) }}</span>
          <span class="chevron" aria-hidden="true">{{ ouvert === m ? '▴' : '▾' }}</span>
        </button>

        <form v-if="ouvert === m" class="detail" @submit.prevent="enregistrer(m)">
          <div class="deux">
            <div class="champ">
              <label :for="'nom-' + i">Nom du modèle</label>
              <input :id="'nom-' + i" v-model="m.nom" type="text" required />
            </div>
            <div class="champ">
              <label :for="'type-' + i">Proposé pour le type</label>
              <select :id="'type-' + i" v-model="m.type">
                <option v-for="t in TYPES" :key="t.id" :value="t.id">{{ t.libelle }}</option>
              </select>
            </div>
          </div>

          <table class="reglages">
            <thead>
              <tr><th>Moment</th><th>Par défaut</th><th>Mention</th></tr>
            </thead>
            <tbody>
              <tr v-for="x in m.moments" :key="x.rubrique_id" :class="{ absent: x.mode === 'absent' }">
                <td class="moment">{{ x.libelle }}</td>
                <td>
                  <select v-model="x.mode" :aria-label="`Par défaut pour ${x.libelle}`">
                    <template v-for="mo in MODES" :key="mo.id">
                      <option v-if="mo.id !== 'psaume' || acceptePsaume(x.libelle)" :value="mo.id">{{ mo.libelle }}</option>
                    </template>
                  </select>
                </td>
                <td>
                  <template v-if="x.mode === 'mention'">
                    <input v-model="x.mention" :list="'mentions-' + i" type="text" :aria-label="`Mention pour ${x.libelle}`" />
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
          <datalist :id="'mentions-' + i">
            <option v-for="mt in MENTIONS" :key="mt" :value="mt" />
          </datalist>

          <div class="actions">
            <button type="button" class="bouton bouton-danger" @click="supprimer(m)">Supprimer</button>
            <span class="espace" />
            <button type="submit" class="bouton bouton-or" :disabled="enCours">{{ enCours ? 'Enregistrement…' : 'Enregistrer le modèle' }}</button>
          </div>
        </form>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.etroit { max-width: 820px; }
.titre-ligne { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
.liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.modele { padding: 0; overflow: hidden; }
.resume {
  width: 100%; background: none; border: none; text-align: left; cursor: pointer; font: inherit;
  display: grid; grid-template-columns: 1fr auto; grid-template-areas: 'nom chevron' 'details chevron';
  padding: 16px 20px; gap: 2px 12px;
}
.nom { grid-area: nom; font-family: var(--police-titre); font-weight: 600; font-size: 19px; color: var(--bleu-nuit); }
.details { grid-area: details; font-size: 14px; color: var(--texte-doux); }
.chevron { grid-area: chevron; align-self: center; color: var(--or-fonce); font-size: 18px; }
.detail { padding: 16px 20px 20px; border-top: 1px solid #ece6d6; }
.deux { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }

.reglages { width: 100%; border-collapse: collapse; margin: 6px 0 16px; }
.reglages th { text-align: left; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--texte-doux); padding: 6px; }
.reglages td { padding: 5px 6px; border-top: 1px solid #f0ebdf; }
.reglages tr.absent .moment { color: var(--texte-doux); text-decoration: line-through; }
.reglages .moment { font-weight: 600; color: var(--bleu-nuit); }
.reglages select, .reglages input {
  min-height: 36px; padding: 4px 8px; border: 1.5px solid #d6d9e2; border-radius: 8px;
  font: 15px var(--police-texte); background: var(--blanc); width: 100%;
}
.actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.espace { flex: 1; }

@media (max-width: 600px) {
  .deux { grid-template-columns: 1fr; }
  .reglages th:nth-child(3), .reglages td:nth-child(3):empty { display: none; }
}
</style>
