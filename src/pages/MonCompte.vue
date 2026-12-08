<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { session, estAdmin, changerMotDePasse } from '../lib/session.js'

const router = useRouter()
const nouveau = ref('')
const confirmation = ref('')
const erreur = ref('')
const succes = ref(false)
const enCours = ref(false)

const obligatoire = computed(() => !!session.membre?.doit_changer_mdp)

async function valider() {
  erreur.value = ''
  succes.value = false
  if (nouveau.value.length < 8) {
    erreur.value = 'Le mot de passe doit contenir au moins 8 caractères.'
    return
  }
  if (nouveau.value !== confirmation.value) {
    erreur.value = 'Les deux mots de passe ne sont pas identiques.'
    return
  }
  const etaitObligatoire = obligatoire.value
  enCours.value = true
  erreur.value = (await changerMotDePasse(nouveau.value)) ?? ''
  enCours.value = false
  if (erreur.value) return
  nouveau.value = ''
  confirmation.value = ''
  succes.value = true
  if (etaitObligatoire) setTimeout(() => router.push('/'), 1500)
}
</script>

<template>
  <section class="conteneur page etroit">
    <h1 class="page-titre">Mon compte</h1>

    <div class="carte identite">
      <p class="nom">{{ session.membre?.nom_affiche || session.utilisateur?.email }}</p>
      <p class="email">{{ session.utilisateur?.email }}</p>
      <p class="role">{{ estAdmin ? 'Administrateur' : 'Contributeur' }}</p>
    </div>

    <form class="carte" @submit.prevent="valider">
      <h2>Changer mon mot de passe</h2>
      <p v-if="obligatoire" class="message-info">
        Bienvenue ! Vous vous êtes connecté avec un mot de passe provisoire : choisissez maintenant votre propre mot de passe.
      </p>
      <div v-if="erreur" class="message-erreur" role="alert">{{ erreur }}</div>
      <div v-if="succes" class="message-succes">Votre mot de passe a été changé.</div>

      <div class="champ">
        <label for="nouveau">Nouveau mot de passe</label>
        <input id="nouveau" v-model="nouveau" type="password" autocomplete="new-password" required />
        <p class="aide">Au moins 8 caractères.</p>
      </div>
      <div class="champ">
        <label for="confirmation">Confirmer le mot de passe</label>
        <input id="confirmation" v-model="confirmation" type="password" autocomplete="new-password" required />
      </div>
      <button type="submit" class="bouton bouton-or" :disabled="enCours">
        {{ enCours ? 'Enregistrement…' : 'Enregistrer' }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.etroit { max-width: 520px; }
.carte { margin-bottom: 18px; }
.carte h2 { font-size: 22px; }
.identite p { margin: 0; }
.nom { font-family: var(--police-titre); font-weight: 600; font-size: 20px; color: var(--bleu-nuit); }
.email { color: var(--texte-doux); }
.role { margin-top: 6px !important; font-size: 13px; font-weight: 700; color: var(--or-fonce); text-transform: uppercase; letter-spacing: 0.06em; }
</style>
