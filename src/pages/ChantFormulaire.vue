<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EditeurParoles from '../components/EditeurParoles.vue'
import Paroles from '../components/Paroles.vue'
import { supabase } from '../lib/supabase.js'
import { repertoire, chargerRepertoire } from '../lib/repertoire.js'
import { session, estAdmin, compterEnAttente } from '../lib/session.js'
import { groupe, chargerGroupe } from '../lib/groupe.js'
import { contenuVide, contenuDepuisChant, contenuNettoye, lienValide } from '../lib/edition.js'

const route = useRoute()
const router = useRouter()

// Trois situations : nouveau chant, modification d'un chant, reprise d'une proposition
const chantId = computed(() => route.params.id ?? null)
const propositionId = computed(() => route.params.pid ?? null)

const etat = ref('chargement') // chargement | pret | introuvable
const contenu = reactive(contenuVide())
const propositionExistante = ref(null) // proposition « en attente » reprise
const erreurs = reactive({})
const messageErreur = ref('')
const enCours = ref(false)
const apercu = ref(false)

const titrePage = computed(() => {
  if (propositionId.value) return 'Modifier ma proposition'
  return chantId.value ? 'Modifier le chant' : 'Ajouter un chant'
})

function remplir(source) {
  Object.assign(contenu, contenuVide(), JSON.parse(JSON.stringify(source)))
}

onMounted(async () => {
  await Promise.all([chargerRepertoire(), chargerGroupe()])

  if (propositionId.value) {
    const { data } = await supabase
      .from('propositions')
      .select('id, chant_id, contenu, statut, auteur_id')
      .eq('id', propositionId.value)
      .maybeSingle()
    if (!data || data.statut !== 'en_attente' || data.auteur_id !== session.utilisateur?.id) {
      etat.value = 'introuvable'
      return
    }
    propositionExistante.value = data
    remplir(data.contenu)
  } else if (chantId.value) {
    const chant = repertoire.chants.find((c) => c.id === chantId.value)
    if (!chant) {
      etat.value = 'introuvable'
      return
    }
    remplir(contenuDepuisChant(chant))
    // Un contributeur qui a déjà une proposition en attente pour ce chant la reprend
    if (!estAdmin.value) {
      const { data } = await supabase
        .from('propositions')
        .select('id, chant_id, contenu')
        .eq('chant_id', chantId.value)
        .eq('auteur_id', session.utilisateur.id)
        .eq('statut', 'en_attente')
        .order('cree_le', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (data) {
        propositionExistante.value = data
        remplir(data.contenu)
      }
    }
  }
  etat.value = 'pret'
})

function basculerRubrique(id) {
  const i = contenu.rubriques.indexOf(id)
  if (i === -1) contenu.rubriques.push(id)
  else contenu.rubriques.splice(i, 1)
}

function verifier() {
  for (const k of Object.keys(erreurs)) delete erreurs[k]
  if (!contenu.titre.trim()) erreurs.titre = 'Le titre est obligatoire.'
  if (!contenu.rubriques.length) erreurs.rubriques = 'Choisissez au moins un moment de la messe.'
  for (const cle of ['lien_partition', 'lien_audio', 'lien_video']) {
    if (!lienValide(contenu[cle].trim())) erreurs[cle] = 'Adresse invalide : elle doit commencer par https://'
  }
  return !Object.keys(erreurs).length
}

async function enregistrer() {
  messageErreur.value = ''
  if (!verifier()) {
    messageErreur.value = 'Certains champs sont à corriger.'
    return
  }
  if (!contenu.paroles.some((b) => b.texte.trim()) && !confirm('Ce chant n’a pas de paroles. Enregistrer quand même ?')) return

  const propre = contenuNettoye(contenu)
  enCours.value = true

  if (estAdmin.value) {
    // L'administrateur publie directement
    const { data, error } = await supabase.rpc('enregistrer_chant', {
      p_chant_id: chantId.value,
      p_contenu: propre,
    })
    enCours.value = false
    if (error) {
      messageErreur.value = 'L’enregistrement a échoué. Réessayez.'
      return
    }
    await chargerRepertoire({ forcer: true })
    router.replace({ path: `/chants/${data}`, query: { enregistre: '1' } })
    return
  }

  // Un contributeur envoie une proposition (ou met à jour la sienne)
  let error
  if (propositionExistante.value) {
    ;({ error } = await supabase
      .from('propositions')
      .update({ contenu: propre })
      .eq('id', propositionExistante.value.id))
  } else {
    ;({ error } = await supabase.from('propositions').insert({
      groupe_id: groupe.donnees.id,
      chant_id: chantId.value,
      contenu: propre,
    }))
  }
  enCours.value = false
  if (error) {
    messageErreur.value = 'L’envoi a échoué. Réessayez.'
    return
  }
  router.replace({ path: '/mes-propositions', query: { envoye: '1' } })
}

async function supprimer() {
  if (!confirm(`Supprimer définitivement le chant « ${contenu.titre} » ?\nCette action ne peut pas être annulée.`)) return
  enCours.value = true
  const { error } = await supabase.from('chants').delete().eq('id', chantId.value)
  enCours.value = false
  if (error) {
    messageErreur.value = 'La suppression a échoué.'
    return
  }
  await chargerRepertoire({ forcer: true })
  await compterEnAttente()
  router.replace('/')
}

function annuler() {
  if (window.history.state?.back) router.back()
  else router.push(chantId.value ? `/chants/${chantId.value}` : '/repertoire')
}

const parolesApercu = computed(() => contenuNettoye(contenu).paroles)
</script>

<template>
  <section class="conteneur page">
    <h1 class="page-titre">{{ titrePage }}</h1>
    <p v-if="!estAdmin" class="page-sous-titre">
      Votre proposition sera visible sur le site après validation par l’administrateur.
    </p>
    <p v-else class="page-sous-titre">En tant qu’administrateur, vos changements sont publiés immédiatement.</p>

    <p v-if="etat === 'chargement'" class="message-info">Chargement…</p>
    <p v-else-if="etat === 'introuvable'" class="message-erreur">
      Ce chant ou cette proposition n’est pas disponible. <RouterLink to="/repertoire">Retour au répertoire</RouterLink>
    </p>

    <form v-else class="grille" novalidate @submit.prevent="enregistrer">
      <div class="colonne-formulaire">
        <p v-if="propositionExistante && !propositionId" class="message-info">
          Vous avez déjà une proposition en attente pour ce chant : vous la modifiez.
        </p>

        <fieldset class="carte">
          <legend>Le chant</legend>
          <div :class="['champ', { invalide: erreurs.titre }]">
            <label for="titre">Titre *</label>
            <input id="titre" v-model="contenu.titre" type="text" required />
            <p v-if="erreurs.titre" class="erreur-champ">{{ erreurs.titre }}</p>
          </div>
          <div class="champ">
            <label for="incipit">Sous-titre / incipit</label>
            <input id="incipit" v-model="contenu.incipit" type="text" />
            <p class="aide">Les premiers mots, utiles pour distinguer deux chants aux titres proches.</p>
          </div>
          <div class="champ">
            <label for="auteur">Auteur / compositeur</label>
            <input id="auteur" v-model="contenu.auteur" type="text" />
          </div>
        </fieldset>

        <fieldset class="carte">
          <legend>Moments de la messe *</legend>
          <div class="cases">
            <label v-for="r in repertoire.rubriques" :key="r.id" :class="{ cochee: contenu.rubriques.includes(r.id) }">
              <input type="checkbox" :checked="contenu.rubriques.includes(r.id)" @change="basculerRubrique(r.id)" />
              {{ r.libelle }}
            </label>
          </div>
          <p v-if="erreurs.rubriques" class="erreur-champ">{{ erreurs.rubriques }}</p>
        </fieldset>

        <fieldset class="carte">
          <legend>Paroles</legend>
          <EditeurParoles v-model="contenu.paroles" />
        </fieldset>

        <fieldset class="carte">
          <legend>Pour les instrumentistes</legend>
          <div class="deux">
            <div class="champ">
              <label for="tonalite">Tonalité habituelle</label>
              <input id="tonalite" v-model="contenu.tonalite" type="text" placeholder="ex. Ré majeur" />
            </div>
            <div class="champ">
              <label for="tonalite_alt">Tonalité alternative</label>
              <input id="tonalite_alt" v-model="contenu.tonalite_alt" type="text" />
            </div>
            <div class="champ">
              <label for="rythme">Rythme / tempo</label>
              <input id="rythme" v-model="contenu.rythme" type="text" placeholder="ex. 4/4, environ 90 bpm" />
            </div>
            <div class="champ">
              <label for="style">Style</label>
              <input id="style" v-model="contenu.style" type="text" placeholder="ex. gospel, Taizé…" />
            </div>
          </div>
          <label class="coche">
            <input v-model="contenu.connu_assemblee" type="checkbox" />
            <span>
              <strong>Connu de l’assemblée</strong><br />
              <small>Sur le feuillet, ce chant pourra passer en « refrain seul » s’il manque de la place.</small>
            </span>
          </label>
        </fieldset>

        <fieldset class="carte">
          <legend>Liens</legend>
          <div v-for="l in [
            { cle: 'lien_partition', libelle: 'Partition (PDF)' },
            { cle: 'lien_audio', libelle: 'Audio' },
            { cle: 'lien_video', libelle: 'Vidéo' },
          ]" :key="l.cle" :class="['champ', { invalide: erreurs[l.cle] }]">
            <label :for="l.cle">{{ l.libelle }}</label>
            <input :id="l.cle" v-model="contenu[l.cle]" type="url" placeholder="https://…" />
            <p v-if="erreurs[l.cle]" class="erreur-champ">{{ erreurs[l.cle] }}</p>
          </div>
        </fieldset>
      </div>

      <aside class="colonne-apercu">
        <div class="apercu-collant">
          <button type="button" class="bouton bouton-clair bascule-apercu" @click="apercu = !apercu">
            {{ apercu ? 'Masquer l’aperçu' : 'Voir l’aperçu' }}
          </button>
          <div :class="['carte', 'apercu', { ouvert: apercu }]">
            <p class="etiquette-apercu">Aperçu</p>
            <h2>{{ contenu.titre || 'Titre du chant' }}</h2>
            <p v-if="contenu.incipit" class="incipit">{{ contenu.incipit }}</p>
            <Paroles :blocs="parolesApercu" />
          </div>
        </div>
      </aside>

      <div class="barre-actions">
        <div v-if="messageErreur" class="message-erreur">{{ messageErreur }}</div>
        <div class="boutons">
          <button
            v-if="estAdmin && chantId"
            type="button"
            class="bouton bouton-danger"
            :disabled="enCours"
            @click="supprimer"
          >
            Supprimer
          </button>
          <span class="espace" />
          <button type="button" class="bouton bouton-clair" :disabled="enCours" @click="annuler">Annuler</button>
          <button type="submit" class="bouton bouton-or" :disabled="enCours">
            {{ enCours ? 'Envoi…' : estAdmin ? 'Enregistrer et publier' : 'Envoyer pour validation' }}
          </button>
        </div>
      </div>
    </form>
  </section>
</template>

<style scoped>
.grille {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 24px;
  align-items: start;
}
.colonne-formulaire { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
fieldset { border: none; margin: 0; }
legend {
  font-family: var(--police-titre);
  font-weight: 600;
  font-size: 20px;
  color: var(--bleu-nuit);
  padding: 0;
  margin-bottom: 14px;
  float: left;
  width: 100%;
}
legend + * { clear: both; }
.erreur-champ { color: var(--erreur); font-size: 14px; margin: 4px 0 0; }

.cases { display: flex; flex-wrap: wrap; gap: 8px; clear: both; }
.cases label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1.5px solid #d6d9e2;
  border-radius: 999px;
  padding: 6px 14px 6px 10px;
  cursor: pointer;
  font-weight: 600;
  font-size: 15px;
  color: var(--bleu-nuit);
  background: var(--blanc);
  user-select: none;
}
.cases label.cochee { background: var(--bleu-nuit); color: var(--or-clair); border-color: var(--bleu-nuit); }
.cases input { accent-color: var(--or); }

.deux { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
.coche { display: flex; gap: 10px; align-items: flex-start; cursor: pointer; }
.coche input { width: 20px; height: 20px; margin-top: 3px; accent-color: var(--or); }
.coche small { color: var(--texte-doux); font-size: 14px; }

.apercu-collant { position: sticky; top: 90px; }
.bascule-apercu { display: none; }
.apercu { max-height: calc(100vh - 120px); overflow: auto; }
.etiquette-apercu {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--or-fonce);
  font-weight: 700;
  margin: 0 0 6px;
}
.apercu h2 { font-size: 22px; margin-bottom: 2px; }
.apercu .incipit { font-style: italic; color: var(--texte-doux); margin: 0 0 14px; }
.apercu :deep(.paroles) { font-size: 16px; }

.barre-actions {
  grid-column: 1 / -1;
  position: sticky;
  bottom: 0;
  background: rgba(251, 248, 241, 0.95);
  backdrop-filter: blur(6px);
  padding: 12px 0;
  border-top: 1px solid #e6e1d4;
  z-index: 5;
}
.barre-actions .message-erreur { margin-bottom: 10px; }
.boutons { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.espace { flex: 1; }

@media (max-width: 900px) {
  .grille { grid-template-columns: 1fr; }
  .colonne-apercu { order: -1; }
  .apercu-collant { position: static; }
  .bascule-apercu { display: inline-flex; width: 100%; }
  .apercu { display: none; margin-top: 10px; max-height: none; }
  .apercu.ouvert { display: block; }
}
@media (max-width: 520px) {
  .deux { grid-template-columns: 1fr; }
  .boutons .bouton { flex: 1; }
  .espace { display: none; }
}
</style>
