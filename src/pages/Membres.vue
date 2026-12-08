<script setup>
import { onMounted, reactive, ref } from 'vue'
import { supabase } from '../lib/supabase.js'
import { session } from '../lib/session.js'

const etat = ref('chargement')
const membres = ref([])
const message = ref('')
const messageErreur = ref('')
const enCours = ref(null)

// Mot de passe provisoire à transmettre (affiché une seule fois)
const provisoire = ref(null) // { nom, email, motDePasse }
const copie = ref(false)

const nouveau = reactive({ nom: '', email: '', role: 'contributeur' })
const formulaireOuvert = ref(false)

async function charger() {
  const { data, error } = await supabase
    .from('membres')
    .select('id, nom_affiche, email, role, actif, doit_changer_mdp, cree_le')
    .order('cree_le')
  if (error) {
    etat.value = 'erreur'
    return
  }
  membres.value = data
  etat.value = 'pret'
}
onMounted(charger)

// Appel de la fonction serveur (création, réinitialisation, suppression)
async function appeler(corps) {
  const { data, error } = await supabase.functions.invoke('gerer-membres', { body: corps })
  if (error) {
    let texte = 'L’opération a échoué.'
    try {
      texte = (await error.context.json()).erreur ?? texte
    } catch { /* réponse illisible */ }
    if (error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') {
      texte = 'La fonction « gerer-membres » ne répond pas. A-t-elle bien été installée dans Supabase ?'
    }
    return { erreur: texte }
  }
  return data
}

function reinitialiserMessages() {
  message.value = ''
  messageErreur.value = ''
  provisoire.value = null
  copie.value = false
}

async function creer() {
  reinitialiserMessages()
  enCours.value = 'creer'
  const r = await appeler({ action: 'creer', ...nouveau })
  enCours.value = null
  if (r.erreur) {
    messageErreur.value = r.erreur
    return
  }
  provisoire.value = { nom: nouveau.nom, email: nouveau.email.trim().toLowerCase(), motDePasse: r.motDePasse }
  Object.assign(nouveau, { nom: '', email: '', role: 'contributeur' })
  formulaireOuvert.value = false
  await charger()
}

async function reinitialiser(m) {
  if (!confirm(`Donner un nouveau mot de passe provisoire à ${m.nom_affiche || m.email} ?\nL’ancien ne fonctionnera plus.`)) return
  reinitialiserMessages()
  enCours.value = m.id
  const r = await appeler({ action: 'reinitialiser', id: m.id })
  enCours.value = null
  if (r.erreur) {
    messageErreur.value = r.erreur
    return
  }
  provisoire.value = { nom: m.nom_affiche, email: m.email, motDePasse: r.motDePasse }
  await charger()
}

async function supprimer(m) {
  if (!confirm(`Supprimer définitivement le compte de ${m.nom_affiche || m.email} ?\nSes propositions en attente seront aussi supprimées. Les chants déjà publiés restent.`)) return
  reinitialiserMessages()
  enCours.value = m.id
  const r = await appeler({ action: 'supprimer', id: m.id })
  enCours.value = null
  if (r.erreur) {
    messageErreur.value = r.erreur
    return
  }
  message.value = 'Le compte a été supprimé.'
  await charger()
}

async function modifier(m, champs, texte) {
  reinitialiserMessages()
  enCours.value = m.id
  const { error } = await supabase.from('membres').update(champs).eq('id', m.id)
  enCours.value = null
  if (error) {
    messageErreur.value = 'La modification a échoué.'
    return
  }
  message.value = texte
  await charger()
}

const basculerActif = (m) =>
  modifier(m, { actif: !m.actif }, m.actif ? 'L’accès a été suspendu.' : 'L’accès a été réactivé.')
const changerRole = (m, role) =>
  modifier(m, { role }, role === 'admin' ? 'Ce compte est maintenant administrateur.' : 'Ce compte est maintenant contributeur.')

const texteAEnvoyer = () =>
  `Bonjour ${provisoire.value.nom},\n` +
  `Voici ton accès au Catalogue SDV :\n` +
  `Adresse : ${window.location.origin}${window.location.pathname}#/connexion\n` +
  `E-mail : ${provisoire.value.email}\n` +
  `Mot de passe provisoire : ${provisoire.value.motDePasse}\n` +
  `Tu devras le changer à ta première connexion.`

async function copier() {
  try {
    await navigator.clipboard.writeText(texteAEnvoyer())
    copie.value = true
  } catch {
    copie.value = false
  }
}
</script>

<template>
  <section class="conteneur page etroit">
    <div class="titre-ligne">
      <div>
        <h1 class="page-titre">Comptes</h1>
        <p class="page-sous-titre">Les personnes qui peuvent proposer ou publier des chants.</p>
      </div>
      <button v-if="!formulaireOuvert" class="bouton bouton-or" @click="formulaireOuvert = true; reinitialiserMessages()">
        + Ajouter un compte
      </button>
    </div>

    <div v-if="message" class="message-succes">{{ message }}</div>
    <div v-if="messageErreur" class="message-erreur">{{ messageErreur }}</div>

    <div v-if="provisoire" class="carte provisoire">
      <h2>Accès de {{ provisoire.nom }}</h2>
      <p>Transmettez ces informations à la personne (par WhatsApp par exemple). Le mot de passe ne sera plus affiché ensuite.</p>
      <dl>
        <dt>E-mail</dt><dd>{{ provisoire.email }}</dd>
        <dt>Mot de passe provisoire</dt><dd class="mdp">{{ provisoire.motDePasse }}</dd>
      </dl>
      <div class="actions">
        <button class="bouton bouton-bleu" @click="copier">{{ copie ? '✓ Message copié' : 'Copier le message à envoyer' }}</button>
        <button class="bouton bouton-clair" @click="provisoire = null">J’ai transmis l’accès</button>
      </div>
    </div>

    <form v-if="formulaireOuvert" class="carte formulaire" @submit.prevent="creer">
      <h2>Nouveau compte</h2>
      <div class="deux">
        <div class="champ">
          <label for="nom">Nom</label>
          <input id="nom" v-model="nouveau.nom" type="text" required autocomplete="off" />
        </div>
        <div class="champ">
          <label for="email">Adresse e-mail</label>
          <input id="email" v-model="nouveau.email" type="email" required autocomplete="off" />
        </div>
      </div>
      <div class="champ">
        <label for="role">Rôle</label>
        <select id="role" v-model="nouveau.role">
          <option value="contributeur">Contributeur — ses propositions passent par votre validation</option>
          <option value="admin">Administrateur — accès complet</option>
        </select>
      </div>
      <div class="actions">
        <button type="button" class="bouton bouton-clair" @click="formulaireOuvert = false">Annuler</button>
        <button type="submit" class="bouton bouton-or" :disabled="enCours === 'creer'">
          {{ enCours === 'creer' ? 'Création…' : 'Créer le compte' }}
        </button>
      </div>
    </form>

    <p v-if="etat === 'chargement'" class="message-info">Chargement…</p>
    <p v-else-if="etat === 'erreur'" class="message-erreur">Impossible de charger les comptes.</p>

    <ul v-else class="liste">
      <li v-for="m in membres" :key="m.id" :class="['carte', 'membre', { suspendu: !m.actif }]">
        <div class="identite">
          <span class="avatar" aria-hidden="true">{{ (m.nom_affiche || m.email || '?').charAt(0).toUpperCase() }}</span>
          <div>
            <p class="nom">
              {{ m.nom_affiche || '—' }}
              <span v-if="m.id === session.utilisateur?.id" class="vous">(vous)</span>
            </p>
            <p class="email">{{ m.email }}</p>
            <p class="etiquettes">
              <span :class="['role', m.role]">{{ m.role === 'admin' ? 'Administrateur' : 'Contributeur' }}</span>
              <span v-if="!m.actif" class="etat-suspendu">Accès suspendu</span>
              <span v-else-if="m.doit_changer_mdp" class="etat-provisoire">Mot de passe provisoire</span>
            </p>
          </div>
        </div>

        <div v-if="m.id !== session.utilisateur?.id" class="actions-membre">
          <select
            :value="m.role"
            :disabled="enCours === m.id"
            aria-label="Rôle"
            @change="changerRole(m, $event.target.value)"
          >
            <option value="contributeur">Contributeur</option>
            <option value="admin">Administrateur</option>
          </select>
          <button class="bouton bouton-clair bouton-petit" :disabled="enCours === m.id" @click="basculerActif(m)">
            {{ m.actif ? 'Suspendre' : 'Réactiver' }}
          </button>
          <button class="bouton bouton-clair bouton-petit" :disabled="enCours === m.id" @click="reinitialiser(m)">
            Nouveau mot de passe
          </button>
          <button class="bouton bouton-danger bouton-petit" :disabled="enCours === m.id" @click="supprimer(m)">
            Supprimer
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.etroit { max-width: 860px; }
.titre-ligne { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
.formulaire, .provisoire { margin-bottom: 20px; }
.formulaire h2, .provisoire h2 { font-size: 22px; }
.deux { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
.actions { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }

.provisoire { border-top-color: var(--succes); background: #f6fbf8; }
.provisoire dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; margin: 12px 0 16px; }
.provisoire dt { color: var(--texte-doux); }
.provisoire dd { margin: 0; font-weight: 600; }
.mdp { font-family: Consolas, 'Courier New', monospace; font-size: 20px; letter-spacing: 0.05em; color: var(--bleu-nuit); }

.liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.membre { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; padding: 16px 20px; }
.membre.suspendu { opacity: 0.7; border-top-color: #c7cddc; }
.identite { display: flex; gap: 14px; align-items: center; }
.avatar {
  width: 44px; height: 44px; border-radius: 50%;
  display: grid; place-items: center;
  background: linear-gradient(135deg, var(--bleu-nuit), var(--bleu));
  color: var(--or-clair); font-family: var(--police-titre); font-weight: 700; font-size: 20px;
  flex-shrink: 0;
}
.nom { margin: 0; font-weight: 600; color: var(--bleu-nuit); font-size: 17px; }
.vous { color: var(--texte-doux); font-weight: 400; }
.email { margin: 0; color: var(--texte-doux); font-size: 14px; word-break: break-all; }
.etiquettes { margin: 6px 0 0; display: flex; gap: 6px; flex-wrap: wrap; }
.etiquettes span { font-size: 12px; font-weight: 700; border-radius: 999px; padding: 2px 10px; }
.role.admin { background: var(--bleu-nuit); color: var(--or-clair); }
.role.contributeur { background: var(--bleu-clair); color: var(--bleu-nuit); }
.etat-suspendu { background: #fbdcd9; color: #8c1d16; }
.etat-provisoire { background: rgba(233, 212, 156, 0.5); color: var(--or-fonce); }

.actions-membre { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.actions-membre select {
  min-height: 36px; border: 1.5px solid #d6d9e2; border-radius: 999px; padding: 4px 10px;
  font: 600 14px var(--police-texte); color: var(--bleu-nuit); background: var(--blanc);
}

@media (max-width: 600px) {
  .deux { grid-template-columns: 1fr; }
  .actions-membre { width: 100%; }
}
</style>
