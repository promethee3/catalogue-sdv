<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import DiffChant from '../components/DiffChant.vue'
import { supabase } from '../lib/supabase.js'
import { repertoire, chargerRepertoire } from '../lib/repertoire.js'
import { session, compterEnAttente } from '../lib/session.js'
import { contenuDepuisChant } from '../lib/edition.js'

const etat = ref('chargement')
const propositions = ref([])
const auteurs = ref(new Map())
const ouverte = ref(null)
const commentaires = reactive({})
const enCours = ref(null)
const message = ref('')
const messageErreur = ref('')

async function charger() {
  etat.value = 'chargement'
  const [p, m] = await Promise.all([
    supabase
      .from('propositions')
      .select('id, chant_id, contenu, auteur_id, cree_le, modifie_le')
      .eq('statut', 'en_attente')
      .order('cree_le'),
    supabase.from('membres').select('id, nom_affiche, email'),
    chargerRepertoire({ forcer: true }),
  ])
  if (p.error) {
    etat.value = 'erreur'
    return
  }
  propositions.value = p.data
  auteurs.value = new Map((m.data ?? []).map((x) => [x.id, x.nom_affiche || x.email]))
  if (propositions.value.length === 1) ouverte.value = propositions.value[0].id
  etat.value = 'pret'
  session.enAttente = propositions.value.length
}

onMounted(charger)

const chantActuel = (p) => {
  if (!p.chant_id) return null
  const chant = repertoire.chants.find((c) => c.id === p.chant_id)
  return chant ? contenuDepuisChant(chant) : null
}

const dateCourte = (d) =>
  new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

async function publier(p) {
  enCours.value = p.id
  messageErreur.value = ''
  const { error } = await supabase.rpc('publier_proposition', { p_id: p.id })
  enCours.value = null
  if (error) {
    messageErreur.value = 'La publication a échoué. Réessayez.'
    return
  }
  message.value = `« ${p.contenu.titre} » est publié.`
  await charger()
  await compterEnAttente()
}

async function refuser(p) {
  if (!confirm(`Refuser la proposition « ${p.contenu.titre} » ?`)) return
  enCours.value = p.id
  messageErreur.value = ''
  const { error } = await supabase
    .from('propositions')
    .update({
      statut: 'refusee',
      commentaire_admin: (commentaires[p.id] ?? '').trim() || null,
      traite_le: new Date().toISOString(),
      traite_par: session.utilisateur.id,
      vue_par_auteur: false,
    })
    .eq('id', p.id)
  enCours.value = null
  if (error) {
    messageErreur.value = 'Le refus n’a pas pu être enregistré. Réessayez.'
    return
  }
  message.value = `La proposition « ${p.contenu.titre} » a été refusée.`
  await charger()
  await compterEnAttente()
}

const vide = computed(() => etat.value === 'pret' && !propositions.value.length)
</script>

<template>
  <section class="conteneur page etroit">
    <h1 class="page-titre">À valider</h1>
    <p class="page-sous-titre">Les ajouts et modifications proposés par les contributeurs.</p>

    <div v-if="message" class="message-succes">{{ message }}</div>
    <div v-if="messageErreur" class="message-erreur">{{ messageErreur }}</div>

    <p v-if="etat === 'chargement'" class="message-info">Chargement…</p>
    <p v-else-if="etat === 'erreur'" class="message-erreur">Impossible de charger les propositions.</p>
    <div v-else-if="vide" class="carte vide">
      <p class="grand"><Icone nom="valider" /></p>
      <p>Aucune proposition en attente.</p>
    </div>

    <ul v-else class="liste">
      <li v-for="p in propositions" :key="p.id" class="carte proposition">
        <button class="resume" :aria-expanded="ouverte === p.id" @click="ouverte = ouverte === p.id ? null : p.id">
          <span :class="['badge', p.chant_id ? 'modif' : 'nouveau']">{{ p.chant_id ? 'Modification' : 'Nouveau chant' }}</span>
          <span class="titre">{{ p.contenu.titre }}</span>
          <span class="meta">par {{ auteurs.get(p.auteur_id) ?? 'un contributeur' }} · {{ dateCourte(p.modifie_le) }}</span>
          <span class="chevron" aria-hidden="true">{{ ouverte === p.id ? '▴' : '▾' }}</span>
        </button>

        <div v-if="ouverte === p.id" class="detail">
          <DiffChant :avant="chantActuel(p)" :apres="p.contenu" :rubriques="repertoire.rubriques" />

          <div class="champ">
            <label :for="'com-' + p.id">Commentaire pour le contributeur (en cas de refus, facultatif)</label>
            <textarea :id="'com-' + p.id" v-model="commentaires[p.id]" rows="2" />
          </div>
          <div class="actions">
            <button class="bouton bouton-danger" :disabled="enCours === p.id" @click="refuser(p)">Refuser</button>
            <button class="bouton bouton-or" :disabled="enCours === p.id" @click="publier(p)">
              {{ enCours === p.id ? 'Publication…' : 'Publier' }}
            </button>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.etroit { max-width: 860px; }
.liste { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 14px; }
.proposition { padding: 0; overflow: hidden; }
.resume {
  width: 100%;
  display: grid;
  grid-template-columns: auto 1fr auto;
  grid-template-areas: 'badge titre chevron' 'badge meta chevron';
  align-items: center;
  gap: 2px 14px;
  text-align: left;
  background: none;
  border: none;
  padding: 16px 20px;
  cursor: pointer;
  font: inherit;
}
.badge { grid-area: badge; font-size: 12px; font-weight: 700; border-radius: 999px; padding: 3px 10px; white-space: nowrap; }
.badge.nouveau { background: #d8f0e0; color: #1d5e37; }
.badge.modif { background: rgba(233, 212, 156, 0.5); color: var(--or-fonce); }
.titre { grid-area: titre; font-family: var(--police-titre); font-weight: 600; font-size: 19px; color: var(--bleu-nuit); }
.meta { grid-area: meta; font-size: 14px; color: var(--texte-doux); }
.chevron { grid-area: chevron; color: var(--or-fonce); font-size: 18px; }
.detail { padding: 4px 20px 20px; border-top: 1px solid #ece6d6; padding-top: 16px; }
.actions { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
.vide { text-align: center; color: var(--texte-doux); }
.vide .grand { font-size: 40px; color: var(--succes); margin: 0; }

@media (max-width: 520px) {
  .resume { grid-template-columns: 1fr auto; grid-template-areas: 'badge chevron' 'titre chevron' 'meta chevron'; }
  .badge { justify-self: start; }
  .actions .bouton { flex: 1; }
}
</style>
