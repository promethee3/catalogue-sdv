<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { supabase } from '../lib/supabase.js'
import { session, estAdmin } from '../lib/session.js'
import { repertoire, chargerRepertoire } from '../lib/repertoire.js'
import { groupe, chargerGroupe } from '../lib/groupe.js'
import { chargerJourLiturgique, lendemain, messeParDefaut } from '../lib/aelf.js'
import {
  TYPES, libelleType, COULEURS, typeSelonDate, dateLongue, dateHeure, aujourdhui,
  momentsDepuisModele, momentsDepuisCelebration, appliquerAelf,
} from '../lib/celebrations.js'

const route = useRoute()
const router = useRouter()

const etat = ref('chargement')
const celebrations = ref([])
const modeles = ref([])
const messageErreur = ref('')

// Formulaire « Nouvelle célébration »
const nouvelle = reactive({ ouvert: false, date: '', type: 'dominicale', typeTouche: false, modele_id: '', depuis: null })
const creation = ref('') // message d'avancement

async function charger() {
  const [c, m] = await Promise.all([
    supabase
      .from('celebrations')
      .select('id, date, type, statut, titre, couleur, accueil, cree_par, modifie_le, modifie_par_nom')
      .order('date', { ascending: false }),
    supabase.from('modeles_celebration').select('id, nom, type, moments').order('ordre'),
    chargerRepertoire(),
    chargerGroupe(),
  ])
  if (c.error) {
    etat.value = 'erreur'
    return
  }
  celebrations.value = c.data
  modeles.value = m.data ?? []
  etat.value = 'pret'
}

onMounted(async () => {
  await charger()
  if (route.query.depuis) ouvrirDepuis(route.query.depuis)
})

const enPreparation = computed(() =>
  celebrations.value.filter((c) => c.statut === 'en_preparation').sort((a, b) => a.date.localeCompare(b.date))
)
const aVenir = computed(() =>
  celebrations.value.filter((c) => c.statut === 'prete' && c.date >= aujourdhui()).sort((a, b) => a.date.localeCompare(b.date))
)
const passees = computed(() => celebrations.value.filter((c) => c.statut === 'prete' && c.date < aujourdhui()))

function ouvrir() {
  Object.assign(nouvelle, { ouvert: true, date: '', type: 'dominicale', typeTouche: false, modele_id: '', depuis: null })
  messageErreur.value = ''
}

function ouvrirDepuis(id) {
  const source = celebrations.value.find((c) => c.id === id)
  if (!source) return
  Object.assign(nouvelle, { ouvert: true, date: '', type: source.type, typeTouche: true, modele_id: '', depuis: source })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// Le type et le modèle se proposent selon la date, tant qu'on ne les a pas changés à la main
watch(() => nouvelle.date, (d) => {
  if (!d || nouvelle.typeTouche) return
  nouvelle.type = typeSelonDate(d)
})
watch(() => nouvelle.type, (t) => {
  if (nouvelle.depuis || nouvelle.modele_id) return
  const modele = modeles.value.find((m) => m.type === t) ?? modeles.value.find((m) => m.type === 'dominicale')
  if (modele) nouvelle.modele_id = modele.id
}, { immediate: true })
watch(modeles, () => {
  if (!nouvelle.modele_id) {
    const modele = modeles.value.find((m) => m.type === nouvelle.type)
    if (modele) nouvelle.modele_id = modele.id
  }
})

async function creer() {
  messageErreur.value = ''
  if (!nouvelle.date) {
    messageErreur.value = 'Choisissez une date.'
    return
  }
  creation.value = 'Préparation…'

  let moments
  let modeleId = null
  if (nouvelle.depuis) {
    const { data } = await supabase.from('celebrations').select('moments').eq('id', nouvelle.depuis.id).single()
    moments = momentsDepuisCelebration(repertoire.rubriques, data ?? { moments: [] })
  } else {
    const modele = modeles.value.find((m) => m.id === nouvelle.modele_id) ?? null
    modeleId = modele?.id ?? null
    moments = momentsDepuisModele(repertoire.rubriques, modele)
  }

  const c = {
    groupe_id: groupe.donnees.id,
    date: nouvelle.date,
    type: nouvelle.type,
    modele_id: modeleId,
    titre: '',
    lectures: [],
    moments,
  }

  // Remplissage automatique depuis l'AELF (sans bloquer s'il ne répond pas)
  let aelfOk = true
  creation.value = 'Interrogation de l’AELF…'
  try {
    const dateLectures = nouvelle.type === 'anticipee' ? lendemain(nouvelle.date) : nouvelle.date
    const jour = await chargerJourLiturgique(dateLectures)
    appliquerAelf(c, jour, messeParDefaut(jour))
  } catch {
    aelfOk = false
  }

  creation.value = 'Enregistrement…'
  const { data, error } = await supabase.from('celebrations').insert(c).select('id').single()
  creation.value = ''
  if (error) {
    messageErreur.value = 'La création a échoué. Réessayez.'
    return
  }
  router.push({ path: `/celebrations/${data.id}`, query: aelfOk ? {} : { aelf: 'erreur' } })
}

const peutSupprimer = (c) => estAdmin.value || c.cree_par === session.utilisateur?.id

async function supprimer(c) {
  if (!confirm(`Supprimer la célébration du ${dateLongue(c.date)} ?\nCette action ne peut pas être annulée.`)) return
  const { error } = await supabase.from('celebrations').delete().eq('id', c.id)
  if (error) {
    messageErreur.value = 'La suppression a échoué.'
    return
  }
  await charger()
}

const teinte = (c) => COULEURS[c.couleur]?.teinte ?? '#c7cddc'
</script>

<template>
  <section class="conteneur page etroit">
    <div class="titre-ligne">
      <div>
        <h1 class="page-titre">Célébrations</h1>
        <p class="page-sous-titre">Préparez les chants d’une messe ou d’une animation.</p>
      </div>
      <button v-if="!nouvelle.ouvert" class="bouton bouton-or" @click="ouvrir">+ Nouvelle célébration</button>
    </div>

    <div v-if="messageErreur" class="message-erreur">{{ messageErreur }}</div>

    <form v-if="nouvelle.ouvert" class="carte nouvelle" @submit.prevent="creer">
      <h2>{{ nouvelle.depuis ? 'Repartir d’une célébration' : 'Nouvelle célébration' }}</h2>
      <p v-if="nouvelle.depuis" class="message-info">
        Les moments et les chants de la célébration du <strong>{{ dateLongue(nouvelle.depuis.date) }}</strong>
        seront repris. Les lectures et le psaume seront ceux de la nouvelle date.
      </p>
      <div class="trois">
        <div class="champ">
          <label for="date">Date</label>
          <input id="date" v-model="nouvelle.date" type="date" required />
        </div>
        <div class="champ">
          <label for="type">Type</label>
          <select id="type" v-model="nouvelle.type" @change="nouvelle.typeTouche = true">
            <option v-for="t in TYPES" :key="t.id" :value="t.id">{{ t.libelle }}</option>
          </select>
        </div>
        <div v-if="!nouvelle.depuis" class="champ">
          <label for="modele">Modèle</label>
          <select id="modele" v-model="nouvelle.modele_id">
            <option value="">Aucun (tous les moments)</option>
            <option v-for="m in modeles" :key="m.id" :value="m.id">{{ m.nom }}</option>
          </select>
        </div>
      </div>
      <p v-if="nouvelle.type === 'anticipee'" class="aide">Les lectures du dimanche suivant seront reprises automatiquement.</p>
      <div class="actions">
        <button type="button" class="bouton bouton-clair" :disabled="!!creation" @click="nouvelle.ouvert = false">Annuler</button>
        <button type="submit" class="bouton bouton-or" :disabled="!!creation">{{ creation || 'Créer et préparer' }}</button>
      </div>
    </form>

    <p v-if="etat === 'chargement'" class="message-info">Chargement…</p>
    <p v-else-if="etat === 'erreur'" class="message-erreur">Impossible de charger les célébrations.</p>

    <template v-else>
      <div v-if="!celebrations.length && !nouvelle.ouvert" class="carte vide">
        <p class="grand"><Icone nom="calendrier" /></p>
        <p>Aucune célébration pour l’instant.</p>
        <button class="bouton bouton-or" @click="ouvrir">Préparer la première</button>
      </div>

      <template v-for="section in [
        { titre: 'En préparation', liste: enPreparation },
        { titre: 'Prêtes, à venir', liste: aVenir },
        { titre: 'Historique', liste: passees },
      ]" :key="section.titre">
        <h2 v-if="section.liste.length" class="section">{{ section.titre }}</h2>
        <ul v-if="section.liste.length" class="liste">
          <li v-for="c in section.liste" :key="c.id" class="carte celebration" :style="{ '--teinte': teinte(c) }">
            <RouterLink :to="`/celebrations/${c.id}`" class="principal">
              <span class="date">{{ dateLongue(c.date) }}</span>
              <span class="titre">{{ c.titre || libelleType(c.type) }}</span>
              <span class="meta">
                <span :class="['statut', c.statut]">{{ c.statut === 'prete' ? 'Prête' : 'En préparation' }}</span>
                {{ libelleType(c.type) }}
                <template v-if="c.modifie_par_nom"> · modifiée par {{ c.modifie_par_nom }}, {{ dateHeure(c.modifie_le) }}</template>
              </span>
            </RouterLink>
            <div class="actions-ligne">
              <RouterLink :to="`/celebrations/${c.id}`" class="bouton bouton-petit" :class="c.statut === 'prete' ? 'bouton-clair' : 'bouton-bleu'">
                {{ c.statut === 'prete' ? 'Ouvrir' : 'Continuer' }}
              </RouterLink>
              <button class="bouton bouton-clair bouton-petit" @click="ouvrirDepuis(c.id)">Repartir de celle-ci</button>
              <button v-if="peutSupprimer(c)" class="bouton bouton-danger bouton-petit" @click="supprimer(c)">Supprimer</button>
            </div>
          </li>
        </ul>
      </template>
    </template>
  </section>
</template>

<style scoped>
.etroit { max-width: 900px; }
.titre-ligne { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
.nouvelle { margin-bottom: 24px; }
.nouvelle h2 { font-size: 22px; }
.trois { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0 16px; }
.aide { color: var(--texte-doux); font-size: 15px; margin-top: -6px; }
.actions { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }

.section {
  font-size: 15px;
  font-family: var(--police-texte);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--or-fonce);
  margin: 26px 0 10px;
}
.liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.celebration {
  padding: 16px 20px;
  border-top: none;
  border-left: 6px solid var(--teinte);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.principal { display: flex; flex-direction: column; text-decoration: none; color: inherit; min-width: 0; flex: 1 1 280px; }
.date { font-size: 14px; color: var(--texte-doux); }
.date::first-letter { text-transform: uppercase; }
.titre { font-family: var(--police-titre); font-weight: 600; font-size: 19px; color: var(--bleu-nuit); }
.meta { font-size: 14px; color: var(--texte-doux); display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 4px; }
.statut { font-size: 12px; font-weight: 700; border-radius: 999px; padding: 2px 10px; }
.statut.en_preparation { background: rgba(233, 212, 156, 0.5); color: var(--or-fonce); }
.statut.prete { background: #d8f0e0; color: #1d5e37; }
.actions-ligne { display: flex; gap: 6px; flex-wrap: wrap; }
.vide { text-align: center; color: var(--texte-doux); }
.vide .grand { font-size: 40px; margin: 0; color: var(--or); }

@media (max-width: 700px) {
  .trois { grid-template-columns: 1fr; }
}
</style>
