<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import ChoixChant from '../components/ChoixChant.vue'
import { supabase } from '../lib/supabase.js'
import { session, estAdmin } from '../lib/session.js'
import { repertoire, chargerRepertoire } from '../lib/repertoire.js'
import { chargerJourLiturgique, lendemain, messeParDefaut } from '../lib/aelf.js'
import {
  TYPES, MENTIONS, MODES, COULEURS, acceptePsaume, dateLongue, dateHeure, appliquerAelf,
} from '../lib/celebrations.js'

const route = useRoute()
const router = useRouter()

const CHAMPS = ['date', 'type', 'statut', 'titre', 'annee', 'couleur', 'temps_liturgique', 'degre', 'messe_aelf', 'accueil', 'lectures', 'moments']

const etat = ref('chargement') // chargement | pret | introuvable
const c = reactive({})
const meta = reactive({ cree_par: null, cree_par_nom: '', modifie_par_nom: '', modifie_le: null })

// ----- Enregistrement automatique -----
const sauvegarde = ref('') // '' | attente | encours | ok | erreur
let minuterie = null
let pret = false

async function enregistrer() {
  clearTimeout(minuterie)
  minuterie = null
  sauvegarde.value = 'encours'
  const maj = {}
  for (const k of CHAMPS) maj[k] = c[k]
  const { data, error } = await supabase
    .from('celebrations')
    .update(maj)
    .eq('id', route.params.id)
    .select('modifie_le, modifie_par_nom')
    .single()
  if (error) {
    sauvegarde.value = 'erreur'
    return false
  }
  Object.assign(meta, data)
  sauvegarde.value = 'ok'
  return true
}

watch(
  c,
  () => {
    if (!pret) return
    sauvegarde.value = 'attente'
    clearTimeout(minuterie)
    minuterie = setTimeout(enregistrer, 900)
  },
  { deep: true }
)

// Ne rien perdre en quittant la page
onBeforeRouteLeave(async () => {
  if (minuterie) await enregistrer()
})
function avantFermeture(e) {
  if (minuterie || sauvegarde.value === 'encours') {
    enregistrer()
    e.preventDefault()
    e.returnValue = ''
  }
}
onMounted(() => window.addEventListener('beforeunload', avantFermeture))
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', avantFermeture)
  clearTimeout(minuterie)
})

// ----- Chargement -----
onMounted(async () => {
  const [{ data }] = await Promise.all([
    supabase.from('celebrations').select('*').eq('id', route.params.id).maybeSingle(),
    chargerRepertoire(),
  ])
  if (!data) {
    etat.value = 'introuvable'
    return
  }
  for (const k of CHAMPS) c[k] = data[k]
  c.accueil ??= ''
  c.titre ??= ''
  c.annee ??= ''
  c.couleur ??= ''
  Object.assign(meta, {
    cree_par: data.cree_par,
    cree_par_nom: data.cree_par_nom,
    modifie_par_nom: data.modifie_par_nom,
    modifie_le: data.modifie_le,
  })
  etat.value = 'pret'
  if (route.query.aelf === 'erreur') aelf.erreur = true
  setTimeout(() => (pret = true), 0)
})

const chantParId = computed(() => new Map(repertoire.chants.map((x) => [x.id, x])))

// ----- AELF -----
const aelf = reactive({ encours: false, erreur: false, messes: null, jour: null })

async function rechargerAelf() {
  if (!confirm('Remplacer le nom du jour, les lectures et le psaume par ceux de l’AELF ?')) return
  aelf.encours = true
  aelf.erreur = false
  aelf.messes = null
  try {
    const date = c.type === 'anticipee' ? lendemain(c.date) : c.date
    const jour = await chargerJourLiturgique(date)
    if (jour.messes.length > 1) {
      aelf.jour = jour
      aelf.messes = jour.messes
    } else {
      appliquerAelf(c, jour, messeParDefaut(jour))
    }
  } catch {
    aelf.erreur = true
  }
  aelf.encours = false
}

function choisirMesse(messe) {
  appliquerAelf(c, aelf.jour, messe)
  aelf.messes = null
}

// ----- Lectures -----
function ajouterLecture() {
  c.lectures.push({ type: 'autre', libelle: 'Lecture', ref: '', choix: [] })
}
function retirerLecture(i) {
  c.lectures.splice(i, 1)
}

// ----- Moments et chants -----
const choix = ref(null) // moment pour lequel on choisit un chant

function deplacer(liste, i, sens) {
  const j = i + sens
  if (j < 0 || j >= liste.length) return
  ;[liste[i], liste[j]] = [liste[j], liste[i]]
}

function ajouterChant(chant) {
  choix.value.chants.push({ chant_id: chant.id })
  choix.value = null
}

function choisirMention(m, valeur) {
  m.mention = valeur
}

const mentionLibre = (m) => m.mention && !MENTIONS.includes(m.mention)

const resume = computed(() => {
  const presents = (c.moments ?? []).filter((m) => m.mode !== 'absent')
  const aChoisir = presents.filter((m) => m.mode === 'chants' && !m.chants.length)
  return { presents: presents.length, aChoisir }
})

// ----- Statut et suppression -----
function basculerStatut() {
  c.statut = c.statut === 'prete' ? 'en_preparation' : 'prete'
}

const peutSupprimer = computed(() => estAdmin.value || meta.cree_par === session.utilisateur?.id)

async function supprimer() {
  if (!confirm(`Supprimer la célébration du ${dateLongue(c.date)} ?\nCette action ne peut pas être annulée.`)) return
  pret = false
  clearTimeout(minuterie)
  minuterie = null
  const { error } = await supabase.from('celebrations').delete().eq('id', route.params.id)
  if (error) {
    pret = true
    alert('La suppression a échoué.')
    return
  }
  router.replace('/celebrations')
}

const teinte = computed(() => COULEURS[c.couleur]?.teinte ?? '#c7cddc')

const texteSauvegarde = computed(() => ({
  attente: 'Modifications en cours…',
  encours: 'Enregistrement…',
  ok: 'Enregistré ✓',
  erreur: 'Échec de l’enregistrement — vérifiez la connexion',
})[sauvegarde.value] ?? '')
</script>

<template>
  <section class="conteneur page etroit">
    <div class="barre-haut">
      <RouterLink to="/celebrations" class="retour">← Célébrations</RouterLink>
      <span :class="['sauvegarde', sauvegarde]" aria-live="polite">{{ texteSauvegarde }}</span>
      <RouterLink v-if="etat === 'pret'" :to="`/celebrations/${route.params.id}/feuillet`" class="bouton bouton-bleu bouton-petit"><Icone nom="document" /> Feuillet</RouterLink>
    </div>

    <p v-if="etat === 'chargement'" class="message-info">Chargement…</p>
    <p v-else-if="etat === 'introuvable'" class="message-erreur">
      Cette célébration n’existe pas ou plus. <RouterLink to="/celebrations">Retour à la liste</RouterLink>
    </p>

    <template v-else>
      <!-- En-tête : le jour -->
      <div class="carte entete" :style="{ '--teinte': teinte }">
        <div class="ligne-titre">
          <div>
            <p class="date-longue">{{ dateLongue(c.date) }}</p>
            <h1>{{ c.titre || 'Célébration' }}<span v-if="c.annee" class="annee"> · Année {{ c.annee }}</span></h1>
          </div>
          <button :class="['bouton', 'statut', c.statut]" @click="basculerStatut">
            {{ c.statut === 'prete' ? '✓ Prête' : 'En préparation' }}
          </button>
        </div>
        <p class="meta">
          Créée par {{ meta.cree_par_nom || '—' }}
          <template v-if="meta.modifie_le"> · dernière modification par {{ meta.modifie_par_nom || '—' }}, {{ dateHeure(meta.modifie_le) }}</template>
        </p>

        <div v-if="aelf.erreur" class="message-erreur">
          L’AELF n’a pas répondu. Vous pouvez remplir le nom du jour et les lectures à la main, ou réessayer plus tard.
        </div>

        <div class="grille-champs">
          <div class="champ">
            <label for="date">Date</label>
            <input id="date" v-model="c.date" type="date" />
          </div>
          <div class="champ">
            <label for="type">Type</label>
            <select id="type" v-model="c.type">
              <option v-for="t in TYPES" :key="t.id" :value="t.id">{{ t.libelle }}</option>
            </select>
          </div>
          <div class="champ large">
            <label for="titre">Nom du jour liturgique</label>
            <input id="titre" v-model="c.titre" type="text" placeholder="ex. 32e dimanche du Temps Ordinaire" />
          </div>
          <div class="champ">
            <label for="annee">Année</label>
            <input id="annee" v-model="c.annee" type="text" maxlength="3" placeholder="A, B ou C" />
          </div>
          <div class="champ">
            <label for="couleur">Couleur liturgique</label>
            <select id="couleur" v-model="c.couleur">
              <option value="">—</option>
              <option v-for="(v, k) in COULEURS" :key="k" :value="k">{{ v.libelle }}</option>
            </select>
          </div>
          <div class="champ large">
            <label for="accueil">Texte d’accueil (facultatif)</label>
            <textarea id="accueil" v-model="c.accueil" rows="2" placeholder="ex. Mariage de Clovis et Lynne — Soyez les bienvenus !" />
          </div>
        </div>

        <div class="aelf">
          <button class="bouton bouton-clair bouton-petit" :disabled="aelf.encours" @click="rechargerAelf">
            {{ aelf.encours ? 'Interrogation de l’AELF…' : 'Remplir depuis l’AELF' }}
          </button>
          <span class="source">Nom du jour, lectures et psaume : source AELF (zone Afrique)<template v-if="c.messe_aelf"> — {{ c.messe_aelf }}</template></span>
        </div>
        <div v-if="aelf.messes" class="choix-messe">
          <p>Ce jour a plusieurs messes. Laquelle ?</p>
          <button v-for="m in aelf.messes" :key="m.nom" class="bouton bouton-bleu bouton-petit" @click="choisirMesse(m)">{{ m.nom }}</button>
        </div>
      </div>

      <!-- Lectures -->
      <div class="carte">
        <h2>Lectures</h2>
        <ul class="lectures">
          <li v-for="(l, i) in c.lectures" :key="i">
            <input v-model="l.libelle" class="libelle" type="text" aria-label="Nom de la lecture" />
            <input v-model="l.ref" class="ref" type="text" aria-label="Référence" placeholder="ex. Mt 25, 1-13" />
            <select v-if="l.choix?.length > 1" v-model="l.ref" aria-label="Version">
              <option v-for="(r, j) in l.choix" :key="r" :value="r">{{ j === 0 ? 'Longue' : 'Brève' }} : {{ r }}</option>
            </select>
            <button class="retirer" aria-label="Retirer cette lecture" @click="retirerLecture(i)">✕</button>
          </li>
        </ul>
        <p v-if="!c.lectures.length" class="vide">Aucune lecture.</p>
        <button class="bouton bouton-clair bouton-petit" @click="ajouterLecture">+ Ajouter une lecture</button>
      </div>

      <!-- Moments de la messe -->
      <div class="titre-moments">
        <h2>Moments de la célébration</h2>
        <p v-if="resume.aChoisir.length" class="reste">
          {{ resume.aChoisir.length }} moment{{ resume.aChoisir.length > 1 ? 's' : '' }} sans chant :
          {{ resume.aChoisir.map((m) => m.libelle).join(', ') }}
        </p>
        <p v-else class="reste ok">✓ Tous les moments présents sont remplis</p>
      </div>

      <ol class="moments">
        <li v-for="m in c.moments" :key="m.rubrique_id" :class="['carte', 'moment', 'mode-' + m.mode]">
          <div class="moment-tete">
            <h3>{{ m.libelle }}</h3>
            <div class="modes" role="radiogroup" :aria-label="`Contenu du moment ${m.libelle}`">
              <template v-for="mo in MODES" :key="mo.id">
                <button
                  v-if="mo.id !== 'psaume' || acceptePsaume(m.libelle)"
                  type="button"
                  role="radio"
                  :aria-checked="m.mode === mo.id"
                  :class="{ actif: m.mode === mo.id }"
                  @click="m.mode = mo.id"
                >
                  {{ mo.libelle }}
                </button>
              </template>
            </div>
          </div>

          <!-- Chants -->
          <div v-if="m.mode === 'chants'" class="corps">
            <ol v-if="m.chants.length" class="chants">
              <li v-for="(ch, i) in m.chants" :key="i">
                <span class="numero" v-if="m.chants.length > 1">{{ i + 1 }}</span>
                <span class="nom">
                  <template v-if="chantParId.get(ch.chant_id)">
                    {{ chantParId.get(ch.chant_id).titre }}
                    <small v-if="chantParId.get(ch.chant_id).incipit">{{ chantParId.get(ch.chant_id).incipit }}</small>
                  </template>
                  <em v-else class="supprime">Chant supprimé du répertoire</em>
                </span>
                <span class="petits-boutons">
                  <button aria-label="Monter" :disabled="i === 0" @click="deplacer(m.chants, i, -1)">↑</button>
                  <button aria-label="Descendre" :disabled="i === m.chants.length - 1" @click="deplacer(m.chants, i, 1)">↓</button>
                  <button aria-label="Retirer" class="suppr" @click="m.chants.splice(i, 1)">✕</button>
                </span>
              </li>
            </ol>
            <button class="bouton bouton-clair bouton-petit" @click="choix = m">
              + {{ m.chants.length ? 'Ajouter un autre chant' : 'Choisir un chant' }}
            </button>
          </div>

          <!-- Mention -->
          <div v-else-if="m.mode === 'mention'" class="corps">
            <div class="mentions">
              <button
                v-for="mt in MENTIONS"
                :key="mt"
                type="button"
                :class="{ actif: m.mention === mt }"
                @click="choisirMention(m, mt)"
              >
                {{ mt }}
              </button>
            </div>
            <input
              :value="mentionLibre(m) ? m.mention : ''"
              type="text"
              class="mention-libre"
              placeholder="ou un texte libre…"
              aria-label="Mention libre"
              @input="m.mention = $event.target.value"
            />
          </div>

          <!-- Psaume du jour -->
          <div v-else-if="m.mode === 'psaume'" class="corps psaume">
            <div class="champ">
              <label :for="'ps-ref-' + m.rubrique_id">Psaume</label>
              <input :id="'ps-ref-' + m.rubrique_id" v-model="m.psaume.ref" type="text" placeholder="ex. Ps 62 (63)" />
            </div>
            <div class="champ">
              <label :for="'ps-ref-' + m.rubrique_id + '-r'">Refrain (R/)</label>
              <textarea :id="'ps-ref-' + m.rubrique_id + '-r'" v-model="m.psaume.refrain" rows="2" />
            </div>
          </div>

          <p v-else class="absent">N’apparaîtra pas sur le feuillet.</p>
        </li>
      </ol>

      <div class="pied-page">
        <button v-if="peutSupprimer" class="bouton bouton-danger" @click="supprimer">Supprimer la célébration</button>
        <span class="espace" />
        <RouterLink :to="`/celebrations/${route.params.id}/feuillet`" class="bouton bouton-bleu"><Icone nom="document" /> Préparer le feuillet</RouterLink>
        <button class="bouton" :class="c.statut === 'prete' ? 'bouton-clair' : 'bouton-or'" @click="basculerStatut">
          {{ c.statut === 'prete' ? 'Remettre en préparation' : '✓ Marquer comme prête' }}
        </button>
      </div>
    </template>

    <ChoixChant
      v-if="choix"
      :rubrique-id="choix.rubrique_id"
      :libelle="choix.libelle"
      :deja-choisis="choix.chants.map((x) => x.chant_id)"
      @choisir="ajouterChant"
      @fermer="choix = null"
    />
  </section>
</template>

<style scoped>
.etroit { max-width: 900px; }
.barre-haut { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
.retour { font-weight: 600; text-decoration: none; color: var(--bleu); }
.sauvegarde { font-size: 14px; color: var(--texte-doux); min-height: 1.4em; }
.sauvegarde.ok { color: var(--succes); font-weight: 600; }
.sauvegarde.erreur { color: var(--erreur); font-weight: 600; }

.carte { margin-bottom: 18px; }
.carte h2, .titre-moments h2 { font-size: 22px; }

.entete { border-top: 6px solid var(--teinte); }
.ligne-titre { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.date-longue { margin: 0; color: var(--texte-doux); }
.date-longue::first-letter { text-transform: uppercase; }
.entete h1 { font-size: clamp(24px, 4.5vw, 32px); margin: 2px 0 0; }
.annee { color: var(--or-fonce); font-size: 0.7em; }
.meta { font-size: 14px; color: var(--texte-doux); margin: 6px 0 16px; }
.statut { border: 1.5px solid; font-size: 15px; }
.statut.en_preparation { background: rgba(233, 212, 156, 0.35); color: var(--or-fonce); border-color: var(--or-clair); }
.statut.prete { background: #d8f0e0; color: #1d5e37; border-color: #b7dfc5; }

.grille-champs { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0 16px; }
.grille-champs .large { grid-column: 1 / -1; }
.aelf { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.source { font-size: 13px; color: var(--texte-doux); }
.choix-messe { margin-top: 12px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; background: var(--bleu-clair); border-radius: 10px; padding: 10px 12px; }
.choix-messe p { margin: 0; width: 100%; font-weight: 600; color: var(--bleu-nuit); }

.lectures { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.lectures li { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.lectures input, .lectures select {
  min-height: 40px; padding: 6px 10px; border: 1.5px solid #d6d9e2; border-radius: 8px;
  font: 16px var(--police-texte); background: var(--blanc);
}
.lectures .libelle { width: 130px; font-weight: 600; color: var(--bleu-nuit); }
.lectures .ref { flex: 1; min-width: 160px; }
.retirer { border: none; background: none; color: var(--erreur); font-size: 18px; cursor: pointer; padding: 6px; }
.vide { color: var(--texte-doux); font-style: italic; }

.titre-moments { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-top: 28px; }
.reste { margin: 0 0 12px; font-size: 14px; color: var(--or-fonce); }
.reste.ok { color: var(--succes); }

.moments { list-style: none; margin: 0; padding: 0; }
.moment { padding: 14px 18px; border-top: none; border-left: 4px solid var(--or); margin-bottom: 10px; }
.moment.mode-absent { border-left-color: #d6d9e2; background: #f7f6f2; box-shadow: none; }
.moment.mode-absent h3 { color: var(--texte-doux); text-decoration: line-through; }
.moment.mode-mention, .moment.mode-psaume { border-left-color: var(--bleu); }
.moment-tete { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.moment h3 {
  margin: 0; font-family: var(--police-texte); font-size: 16px; font-weight: 700;
  text-transform: uppercase; letter-spacing: 0.04em; text-decoration: underline; text-underline-offset: 3px;
}
.modes { display: inline-flex; border: 1px solid #d6d9e2; border-radius: 999px; overflow: hidden; flex-wrap: wrap; }
.modes button {
  border: none; background: var(--blanc); padding: 6px 12px; cursor: pointer;
  font: 600 13px var(--police-texte); color: var(--texte-doux);
}
.modes button.actif { background: var(--bleu-nuit); color: var(--or-clair); }
.corps { margin-top: 12px; }
.absent { margin: 8px 0 0; font-size: 14px; color: var(--texte-doux); font-style: italic; }

.chants { list-style: none; margin: 0 0 10px; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.chants li {
  display: flex; align-items: center; gap: 10px;
  background: var(--creme); border-radius: 10px; padding: 8px 10px;
}
.numero {
  width: 24px; height: 24px; border-radius: 50%; background: var(--bleu-nuit); color: var(--or-clair);
  display: grid; place-items: center; font-size: 13px; font-weight: 700; flex-shrink: 0;
}
.nom { flex: 1; min-width: 0; font-family: var(--police-titre); font-weight: 600; color: var(--bleu-nuit); }
.nom small { display: block; font-family: var(--police-texte); font-weight: 400; font-style: italic; color: var(--texte-doux); font-size: 13px; }
.supprime { color: var(--erreur); }
.petits-boutons { display: flex; gap: 4px; }
.petits-boutons button {
  width: 32px; height: 32px; border: 1px solid #d6d9e2; border-radius: 8px;
  background: var(--blanc); cursor: pointer; color: var(--bleu-nuit);
}
.petits-boutons button:disabled { opacity: 0.3; cursor: default; }
.petits-boutons .suppr { color: var(--erreur); }

.mentions { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
.mentions button {
  border: 1.5px solid #d6d9e2; background: var(--blanc); border-radius: 999px; padding: 5px 14px;
  cursor: pointer; font: 600 14px var(--police-texte); color: var(--bleu-nuit);
}
.mentions button.actif { background: var(--bleu-nuit); border-color: var(--bleu-nuit); color: var(--or-clair); }
.mention-libre {
  width: 100%; min-height: 40px; padding: 6px 12px; border: 1.5px solid #d6d9e2; border-radius: 8px;
  font: 16px var(--police-texte);
}
.psaume .champ { margin-bottom: 10px; }

.pied-page { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-top: 24px; }
.espace { flex: 1; }

@media (max-width: 600px) {
  .grille-champs { grid-template-columns: 1fr; }
  .moment { padding: 12px 14px; }
  .modes { width: 100%; }
  .modes button { flex: 1; padding: 7px 6px; }
  .lectures .libelle { width: 100%; }
  .pied-page .bouton { flex: 1; }
  .espace { display: none; }
}
</style>
