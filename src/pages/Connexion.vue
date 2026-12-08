<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { seConnecter } from '../lib/session.js'

const route = useRoute()
const router = useRouter()
const email = ref('')
const motDePasse = ref('')
const erreur = ref('')
const enCours = ref(false)

async function valider() {
  erreur.value = ''
  enCours.value = true
  const probleme = await seConnecter(email.value.trim(), motDePasse.value)
  enCours.value = false
  if (probleme) {
    erreur.value = probleme
    return
  }
  const suite = typeof route.query.suite === 'string' && route.query.suite.startsWith('/') ? route.query.suite : '/'
  router.push(suite)
}
</script>

<template>
  <section class="conteneur zone">
    <form class="carte formulaire" @submit.prevent="valider">
      <h1>Connexion</h1>
      <p class="explication">Réservée aux contributeurs et à l’administrateur du répertoire.</p>

      <div v-if="erreur" class="message-erreur" role="alert">{{ erreur }}</div>

      <div class="champ">
        <label for="email">Adresse e-mail</label>
        <input id="email" v-model="email" type="email" autocomplete="email" required />
      </div>
      <div class="champ">
        <label for="mdp">Mot de passe</label>
        <input id="mdp" v-model="motDePasse" type="password" autocomplete="current-password" required />
      </div>

      <button class="bouton bouton-or plein" type="submit" :disabled="enCours">
        {{ enCours ? 'Connexion…' : 'Se connecter' }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.zone { display: flex; justify-content: center; padding-top: 48px; padding-bottom: 48px; }
.formulaire { width: 100%; max-width: 420px; }
.formulaire h1 { font-size: 30px; }
.explication { color: var(--texte-doux); margin-top: 0; }
.plein { width: 100%; margin-top: 8px; }
</style>
