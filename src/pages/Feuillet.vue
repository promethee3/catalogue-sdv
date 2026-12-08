<script setup>
import '@fontsource/source-sans-3/700.css'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import FeuilletApercu from '../components/FeuilletApercu.vue'
import EditeurParoles from '../components/EditeurParoles.vue'
import { supabase } from '../lib/supabase.js'
import { repertoire, chargerRepertoire } from '../lib/repertoire.js'
import { groupe, chargerGroupe, logoGroupe } from '../lib/groupe.js'
import { VERSIONS } from '../lib/version.js'
import { dateLongue } from '../lib/celebrations.js'
import { etiquetteBloc } from '../lib/edition.js'
import { chargerPolices } from '../lib/feuillet/polices.js'
import { NIVEAUX, FORMATS, TAILLE_DEFAUT, reglagesFeuillet, parolesDuChant, texteWhatsApp, titreDuJour } from '../lib/feuillet/contenu.js'
import { mettreEnPage } from '../lib/feuillet/mise-en-page.js'
import { ajusterAutomatiquement } from '../lib/feuillet/ajustement.js'
import { chargerLogo, fabriquerPdf } from '../lib/feuillet/pdf.js'

const route = useRoute()
const id = route.params.id

const etat = ref('chargement') // chargement | pret | introuvable | erreur
const c = reactive({})
const colonneManquante = ref(false)
const ressources = reactive({ polices: null, logo: null })

// ----- Enregistrement automatique (moments et réglages du feuillet) -----
const sauvegarde = ref('')
let minuterie = null
let pret = false

async function enregistrer() {
  clearTimeout(minuterie)
  minuterie = null
  sauvegarde.value = 'encours'
  const maj = { moments: c.moments }
  if (!colonneManquante.value) maj.feuillet = c.feuillet
  const { error } = await supabase.from('celebrations').update(maj).eq('id', id)
  sauvegarde.value = error ? 'erreur' : 'ok'
}
watch(
  () => [c.moments, c.feuillet],
  () => {
    if (!pret) return
    sauvegarde.value = 'attente'
    clearTimeout(minuterie)
    minuterie = setTimeout(enregistrer, 900)
  },
  { deep: true }
)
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
  try {
    const [{ data }] = await Promise.all([
      supabase.from('celebrations').select('*').eq('id', id).maybeSingle(),
      chargerRepertoire(),
      chargerGroupe(),
    ])
    if (!data) {
      etat.value = 'introuvable'
      return
    }
    colonneManquante.value = !('feuillet' in data)
    Object.assign(c, data, { feuillet: reglagesFeuillet(data.feuillet ?? {}) })
    const [polices, logo] = await Promise.all([chargerPolices(), chargerLogo(logoGroupe.value)])
    ressources.polices = polices
    ressources.logo = logo
    etat.value = 'pret'
    setTimeout(() => (pret = true), 0)
  } catch {
    etat.value = 'erreur'
  }
})

const chantParId = computed(() => new Map(repertoire.chants.map((x) => [x.id, x])))
const tailleMin = computed(() => Number(groupe.donnees?.taille_police_min ?? 8))
const contexte = computed(() => ({
  chantParId: chantParId.value,
  logo: ressources.logo,
  largeur: ressources.polices.largeur,
  min: tailleMin.value,
}))

// ----- Livret calculé en direct -----
const livret = computed(() => (etat.value === 'pret' ? mettreEnPage(c, groupe.donnees, contexte.value) : null))
const page4 = computed(() => livret.value?.pages.find((p) => p.numero === 4))

// ----- Chants et niveaux d'affichage -----
const chantsDuFeuillet = computed(() => {
  const liste = []
  for (const m of c.moments ?? []) {
    if (m.mode !== 'chants') continue
    m.chants.forEach((entree, j) => {
      const chant = chantParId.value.get(entree.chant_id)
      if (chant) liste.push({ cle: `${m.rubrique_id}-${j}`, libelle: m.chants.length > 1 ? `${m.libelle} ${j + 1}` : m.libelle, entree, chant })
    })
  }
  return liste
})

function couplets(x) {
  return parolesDuChant(x.entree, x.chant).filter((b) => b.type === 'couplet')
}

function changerNiveau(x, niveau) {
  x.entree.niveau = niveau
  if (niveau === 'choix' && !Array.isArray(x.entree.couplets)) {
    x.entree.couplets = couplets(x).map((_, i) => i).slice(0, 2)
  }
}

function basculerCouplet(x, i) {
  const liste = new Set(x.entree.couplets ?? [])
  liste.has(i) ? liste.delete(i) : liste.add(i)
  x.entree.couplets = [...liste].sort((a, b) => a - b)
}

const retouche = ref(null) // clé du chant dont on retouche le texte
function retoucher(x) {
  if (!Array.isArray(x.entree.paroles)) x.entree.paroles = JSON.parse(JSON.stringify(x.chant.paroles ?? []))
  retouche.value = x.cle
}
function annulerRetouche(x) {
  if (!confirm('Revenir au texte du répertoire ? Les retouches faites pour cette célébration seront perdues.')) return
  delete x.entree.paroles
  retouche.value = null
}

// ----- Textes libres -----
const positions = computed(() => [
  { id: '', libelle: 'Tout au début' },
  ...(c.moments ?? []).filter((m) => m.mode !== 'absent').map((m) => ({ id: m.rubrique_id, libelle: `Après « ${m.libelle} »` })),
])
function ajouterBlocLibre() {
  c.feuillet.blocs.push({ apres: '', titre: 'Annonce', texte: '' })
}

// ----- Page 4 : texte de la célébration ou texte du groupe -----
function champPage4(cle) {
  return computed({
    get: () => c.feuillet?.[cle] ?? groupe.donnees?.[cle] ?? '',
    set: (v) => (c.feuillet[cle] = v),
  })
}
const priereTitre = champPage4('priere_titre')
const priereTexte = champPage4('priere_texte')
const messageFin = champPage4('message_fin')
const page4Modifiee = computed(() => ['priere_titre', 'priere_texte', 'message_fin'].some((k) => c.feuillet?.[k] != null))
function retablirPage4() {
  for (const k of ['priere_titre', 'priere_texte', 'message_fin']) c.feuillet[k] = null
}

// ----- Taille du texte -----
const tailleAffichee = computed(() => String(c.feuillet?.taille ?? TAILLE_DEFAUT).replace('.', ','))
function changerTaille(delta) {
  const t = Math.round(((c.feuillet.taille ?? TAILLE_DEFAUT) + delta) * 4) / 4
  c.feuillet.taille = Math.min(13, Math.max(tailleMin.value, t))
  ajustement.value = null
}

// ----- Ajustement automatique -----
const ajustement = ref(null) // { message, precedent }
function ajuster() {
  const precedent = {
    taille: c.feuillet.taille,
    niveaux: chantsDuFeuillet.value.map((x) => [x.entree, x.entree.niveau]),
  }
  const r = ajusterAutomatiquement(c, contexte.value)
  c.feuillet.taille = r.taille
  const refrains = []
  for (const p of r.passesEnRefrain) {
    c.moments[p.mi].chants[p.ci].niveau = 'refrain'
    refrains.push(p.titre)
  }
  let message = r.taille < TAILLE_DEFAUT
    ? `Texte réduit à ${String(r.taille).replace('.', ',')} pt.`
    : 'Tout tient à la taille normale.'
  if (refrains.length) message += ` Passés en refrain seul (chants connus de l’assemblée) : ${refrains.join(', ')}.`
  if (!r.tient) message += ` Il reste ${r.lignesEnTrop} ligne${r.lignesEnTrop > 1 ? 's' : ''} de trop : choisissez des couplets ou mettez un chant en « titre seul ».`
  else message += ' Vérifiez l’aperçu.'
  ajustement.value = { message, tient: r.tient, precedent }
}
function annulerAjustement() {
  const p = ajustement.value.precedent
  c.feuillet.taille = p.taille
  for (const [entree, niveau] of p.niveaux) {
    if (niveau === undefined) delete entree.niveau
    else entree.niveau = niveau
  }
  ajustement.value = null
}

// ----- PDF et WhatsApp -----
const fabrication = ref(false)
const nomFichier = computed(() => {
  const titre = titreDuJour(c).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, ' ').trim().replace(/\s+/g, '-')
  return `Feuillet-${c.date}-${titre}.pdf`
})

async function telecharger() {
  fabrication.value = true
  try {
    const octets = await fabriquerPdf(livret.value, {
      octetsPolices: ressources.polices.octets,
      logo: ressources.logo,
      titre: `${titreDuJour(c)} — ${groupe.donnees?.nom ?? ''}`,
    })
    const url = URL.createObjectURL(new Blob([octets], { type: 'application/pdf' }))
    const lien = document.createElement('a')
    lien.href = url
    lien.download = nomFichier.value
    document.body.appendChild(lien)
    lien.click()
    lien.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch {
    alert('La fabrication du PDF a échoué. Réessayez.')
  }
  fabrication.value = false
}

const copie = ref('')
async function copierWhatsApp() {
  const texte = texteWhatsApp(c, chantParId.value, groupe.donnees)
  try {
    await navigator.clipboard.writeText(texte)
    copie.value = 'Texte copié ✓ — collez-le dans WhatsApp.'
  } catch {
    texteACopier.value = texte
    copie.value = ''
  }
  setTimeout(() => (copie.value = ''), 5000)
}
const texteACopier = ref('')
const peutPartager = typeof navigator !== 'undefined' && !!navigator.share
async function partager() {
  try {
    await navigator.share({ text: texteWhatsApp(c, chantParId.value, groupe.donnees) })
  } catch { /* partage annulé */ }
}

const texteSauvegarde = computed(() => ({
  attente: 'Modifications en cours…',
  encours: 'Enregistrement…',
  ok: 'Enregistré ✓',
  erreur: 'Échec de l’enregistrement — vérifiez la connexion',
})[sauvegarde.value] ?? '')
</script>

<template>
  <section class="conteneur page large">
    <div class="barre-haut">
      <RouterLink :to="`/celebrations/${id}`" class="retour">← Préparation de la célébration</RouterLink>
      <span v-if="texteSauvegarde" :class="['sauvegarde', sauvegarde]">{{ texteSauvegarde }}</span>
    </div>

    <p v-if="etat === 'chargement'" class="message-info">Préparation du feuillet…</p>
    <p v-else-if="etat === 'introuvable'" class="message-erreur">Cette célébration n’existe pas ou a été supprimée.</p>
    <p v-else-if="etat === 'erreur'" class="message-erreur">Impossible de préparer le feuillet. Vérifiez la connexion et rechargez la page.</p>

    <template v-else>
      <h1 class="page-titre">Feuillet</h1>
      <p class="page-sous-titre"><span class="date-longue">{{ dateLongue(c.date) }}</span> — {{ titreDuJour(c) }}</p>

      <div v-if="colonneManquante" class="message-erreur">
        Les réglages du feuillet ne peuvent pas encore être enregistrés : le script
        <strong>08-feuillet.sql</strong> doit être exécuté dans Supabase.
      </div>

      <div class="grille">
        <!-- Côté réglages (sur ordinateur, il défile indépendamment de l'aperçu) -->
        <div class="cote-reglages">
        <!-- État et actions principales -->
        <div class="carte etat">
          <p v-if="livret.lignesEnTrop > 0" class="alerte trop">
            ⚠ Dépasse de <strong>{{ livret.lignesEnTrop }} ligne{{ livret.lignesEnTrop > 1 ? 's' : '' }}</strong> en page 3.
          </p>
          <p v-if="page4?.depasse" class="alerte trop">
            ⚠ La page 4 déborde : raccourcissez la prière ou masquez-la.
          </p>
          <p v-if="livret.lignesEnTrop === 0 && !page4?.depasse" class="alerte ok">✓ Tout tient sur les 4 pages.</p>

          <div v-if="ajustement" :class="['resultat', ajustement.tient ? 'bon' : 'partiel']">
            <p>{{ ajustement.message }}</p>
            <button class="bouton bouton-clair bouton-petit" @click="annulerAjustement">Annuler l’ajustement</button>
          </div>

          <div class="actions">
            <button class="bouton bouton-clair" @click="ajuster">✨ Ajuster automatiquement</button>
            <button class="bouton bouton-or" :disabled="fabrication" @click="telecharger">
              {{ fabrication ? 'Fabrication…' : '⬇ Télécharger le PDF' }}
            </button>
          </div>
          <div class="actions">
            <button class="bouton bouton-clair bouton-petit" @click="copierWhatsApp">💬 Copier le texte pour WhatsApp</button>
            <button v-if="peutPartager" class="bouton bouton-clair bouton-petit" @click="partager">Partager…</button>
          </div>
          <p v-if="copie" class="message-succes petit">{{ copie }}</p>
          <div v-if="texteACopier" class="champ">
            <label for="whatsapp">Sélectionnez ce texte et copiez-le :</label>
            <textarea id="whatsapp" :value="texteACopier" rows="8" readonly @focus="$event.target.select()" />
          </div>

          <div class="reglages-ligne">
            <div class="champ">
              <label for="format">Papier</label>
              <select id="format" v-model="c.feuillet.format">
                <option v-for="(f, cle) in FORMATS" :key="cle" :value="cle">{{ f.libelle }}</option>
              </select>
            </div>
            <div class="champ">
              <label for="version">Version</label>
              <select id="version" v-model="c.feuillet.version">
                <option v-for="v in VERSIONS" :key="v.id" :value="v.id">{{ v.libelle }}</option>
              </select>
            </div>
            <div class="champ">
              <span class="label">Taille du texte</span>
              <div class="taille">
                <button class="bouton bouton-clair bouton-petit" aria-label="Texte plus petit" :disabled="c.feuillet.taille <= tailleMin" @click="changerTaille(-0.25)">−</button>
                <span>{{ tailleAffichee }} pt</span>
                <button class="bouton bouton-clair bouton-petit" aria-label="Texte plus grand" @click="changerTaille(0.25)">+</button>
              </div>
            </div>
          </div>
          <p class="aide">
            Impression : recto-verso, <strong>retournement sur le bord court</strong>, puis pliez la feuille en deux.
          </p>
        </div>

        <!-- Réglages détaillés -->
        <div class="details">
          <div class="carte">
            <h2>Chants</h2>
            <p class="aide">Pour gagner de la place, choisissez ce qui s’affiche de chaque chant.</p>
            <p v-if="!chantsDuFeuillet.length" class="vide">Aucun chant choisi pour l’instant.</p>
            <ul class="chants">
              <li v-for="x in chantsDuFeuillet" :key="x.cle">
                <div class="chant-tete">
                  <span class="moment">{{ x.libelle }}</span>
                  <span class="titre">{{ x.chant.titre }}</span>
                  <span v-if="x.chant.connu_assemblee" class="badge">connu de l’assemblée</span>
                  <span v-if="Array.isArray(x.entree.paroles)" class="badge retouche">texte retouché</span>
                </div>
                <div class="niveaux" role="radiogroup" :aria-label="`Affichage de ${x.chant.titre}`">
                  <button
                    v-for="n in NIVEAUX"
                    :key="n.id"
                    :class="{ actif: (x.entree.niveau ?? 'complet') === n.id }"
                    role="radio"
                    :aria-checked="(x.entree.niveau ?? 'complet') === n.id"
                    @click="changerNiveau(x, n.id)"
                  >{{ n.libelle }}</button>
                </div>
                <div v-if="x.entree.niveau === 'choix'" class="couplets">
                  <label v-for="(b, i) in couplets(x)" :key="i">
                    <input type="checkbox" :checked="(x.entree.couplets ?? []).includes(i)" @change="basculerCouplet(x, i)" />
                    {{ etiquetteBloc(b) || 'Couplet' }} {{ b.texte.slice(0, 32) }}…
                  </label>
                  <span v-if="!couplets(x).length" class="vide">Ce chant n’a pas de couplets.</span>
                </div>
                <div class="retouche-actions">
                  <button v-if="retouche !== x.cle" class="bouton-lien" @click="retoucher(x)">✏️ Retoucher le texte pour cette célébration</button>
                  <button v-else class="bouton-lien" @click="retouche = null">Fermer la retouche</button>
                  <button v-if="Array.isArray(x.entree.paroles)" class="bouton-lien danger" @click="annulerRetouche(x)">Revenir au texte du répertoire</button>
                </div>
                <div v-if="retouche === x.cle" class="zone-retouche">
                  <p class="aide">Ces changements ne valent que pour ce feuillet. Pour corriger une faute pour toujours, modifiez la fiche du chant.</p>
                  <EditeurParoles v-model="x.entree.paroles" />
                </div>
              </li>
            </ul>
          </div>

          <div class="carte">
            <h2>Textes libres</h2>
            <p class="aide">Une annonce, une intention particulière… placée où vous voulez entre les chants.</p>
            <div v-for="(b, i) in c.feuillet.blocs" :key="i" class="bloc-libre">
              <div class="deux">
                <div class="champ">
                  <label :for="`pos-${i}`">Emplacement</label>
                  <select :id="`pos-${i}`" v-model="b.apres">
                    <option v-for="p in positions" :key="p.id" :value="p.id">{{ p.libelle }}</option>
                  </select>
                </div>
                <div class="champ">
                  <label :for="`tit-${i}`">Titre</label>
                  <input :id="`tit-${i}`" v-model="b.titre" type="text" />
                </div>
              </div>
              <div class="champ">
                <label :for="`txt-${i}`">Texte</label>
                <textarea :id="`txt-${i}`" v-model="b.texte" rows="3" />
              </div>
              <button class="bouton-lien danger" @click="c.feuillet.blocs.splice(i, 1)">Retirer ce texte</button>
            </div>
            <button class="bouton bouton-clair bouton-petit" @click="ajouterBlocLibre">+ Ajouter un texte libre</button>
          </div>

          <div class="carte">
            <h2>Page 4 — dos du livret</h2>
            <p class="aide">Par défaut, ce sont les textes des réglages du groupe. Vos changements ici ne valent que pour cette célébration.</p>
            <label class="case">
              <input :checked="!c.feuillet.masquer_priere" type="checkbox" @change="c.feuillet.masquer_priere = !$event.target.checked" />
              Afficher la prière
            </label>
            <template v-if="!c.feuillet.masquer_priere">
              <div class="champ">
                <label for="p-titre">Titre de la prière</label>
                <input id="p-titre" v-model="priereTitre" type="text" />
              </div>
              <div class="champ">
                <label for="p-texte">Texte de la prière</label>
                <textarea id="p-texte" v-model="priereTexte" rows="8" />
              </div>
            </template>
            <label class="case">
              <input :checked="!c.feuillet.masquer_message" type="checkbox" @change="c.feuillet.masquer_message = !$event.target.checked" />
              Afficher le message de fin
            </label>
            <div v-if="!c.feuillet.masquer_message" class="champ">
              <label for="p-message">Message de fin</label>
              <input id="p-message" v-model="messageFin" type="text" />
            </div>
            <button v-if="page4Modifiee" class="bouton-lien" @click="retablirPage4">↺ Reprendre les textes du groupe</button>
          </div>
        </div>
        </div>

        <!-- Aperçu -->
        <div class="colonne-apercu">
          <FeuilletApercu :livret="livret" :logo-url="ressources.logo?.url ?? ''" />
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.large { max-width: 1240px; }
.barre-haut { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
.retour { color: var(--bleu); font-weight: 600; text-decoration: none; }
.sauvegarde { font-size: 14px; color: var(--texte-doux); }
.sauvegarde.ok { color: #1d5e37; }
.sauvegarde.erreur { color: #b52b27; font-weight: 600; }
.date-longue { display: inline-block; }
.date-longue::first-letter { text-transform: uppercase; }

/* Sur ordinateur : deux colonnes qui défilent chacune de leur côté */
.grille {
  display: grid;
  grid-template-columns: minmax(0, 400px) minmax(0, 1fr);
  grid-template-areas: 'reglages apercu';
  gap: 20px;
  align-items: start;
  margin-top: 18px;
}
.cote-reglages, .colonne-apercu {
  position: sticky;
  top: 84px;
  max-height: calc(100vh - 100px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--or-clair) transparent;
}
.cote-reglages { grid-area: reglages; display: flex; flex-direction: column; gap: 20px; padding: 2px 8px 16px 2px; }
.colonne-apercu { grid-area: apercu; padding: 2px 8px 16px 4px; }
.details { display: flex; flex-direction: column; gap: 20px; }
.carte h2 { font-size: 21px; margin-bottom: 4px; }

.alerte { margin: 0 0 10px; padding: 10px 12px; border-radius: 10px; font-weight: 600; }
.alerte.ok { background: #d8f0e0; color: #1d5e37; }
.alerte.trop { background: #fbe3e2; color: #9e2420; }
.resultat { border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; font-size: 15px; }
.resultat p { margin: 0 0 8px; }
.resultat.bon { background: var(--bleu-clair); }
.resultat.partiel { background: rgba(233, 212, 156, 0.4); }
.actions { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.petit { font-size: 14px; padding: 8px 12px; }
.reglages-ligne { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; margin-top: 6px; }
.reglages-ligne .champ:last-child { grid-column: 1 / -1; }
.label { font-weight: 600; color: var(--bleu-nuit); display: block; margin-bottom: 6px; }
.taille { display: flex; align-items: center; gap: 12px; }
.taille span { min-width: 64px; text-align: center; font-weight: 700; color: var(--bleu-nuit); }
.aide { color: var(--texte-doux); font-size: 14px; margin: 0 0 12px; }
.vide { color: var(--texte-doux); font-style: italic; }

.chants { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.chants li { border-top: 1px solid #ece6d6; padding: 12px 0; }
.chant-tete { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: baseline; margin-bottom: 8px; }
.moment { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--or-fonce); width: 100%; }
.titre { font-weight: 600; color: var(--bleu-nuit); }
.badge { font-size: 12px; background: var(--bleu-clair); color: var(--bleu); border-radius: 99px; padding: 1px 8px; }
.badge.retouche { background: rgba(233, 212, 156, 0.5); color: var(--or-fonce); }
.niveaux { display: flex; flex-wrap: wrap; gap: 4px; }
.niveaux button {
  border: 1.5px solid #d6d9e2; background: var(--blanc); border-radius: 99px; padding: 4px 11px;
  font: 14px var(--police-texte); cursor: pointer; color: var(--texte);
}
.niveaux button.actif { background: var(--bleu-nuit); border-color: var(--bleu-nuit); color: var(--blanc); font-weight: 600; }
.couplets { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; font-size: 14px; }
.couplets label { display: flex; gap: 8px; align-items: center; }
.retouche-actions { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 8px; }
.bouton-lien { background: none; border: none; padding: 0; color: var(--bleu); font: 600 14px var(--police-texte); cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.bouton-lien.danger { color: #b52b27; }
.zone-retouche { margin-top: 10px; background: #fbf9f3; border-radius: 10px; padding: 12px; }

.bloc-libre { border-top: 1px solid #ece6d6; padding: 12px 0; }
.deux { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
.case { display: flex; gap: 8px; align-items: center; font-weight: 600; color: var(--bleu-nuit); margin: 8px 0; }

@media (max-width: 900px) {
  /* Sur téléphone : une seule page qui défile (réglages, aperçu, puis détails) */
  .grille { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'etat' 'apercu' 'details'; }
  .cote-reglages { display: contents; }
  .etat { grid-area: etat; }
  .details { grid-area: details; }
  .colonne-apercu { position: static; max-height: none; overflow: visible; padding: 0; }
}
@media (max-width: 480px) {
  .deux { grid-template-columns: 1fr; }
}
</style>
