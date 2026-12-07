<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from '../lib/supabase.js'
import { session, estConnecte, estAdmin } from '../lib/session.js'

const logo = `${import.meta.env.BASE_URL}logo.png`

// Vérification de la liaison avec la base (étape 1)
const etatBase = ref('chargement') // chargement | ok | erreur
const groupe = ref(null)
const rubriques = ref([])

onMounted(async () => {
  const [g, r] = await Promise.all([
    supabase.from('groupes').select('nom, message_fin').eq('slug', 'sdv').maybeSingle(),
    supabase.from('rubriques').select('libelle, ordre').order('ordre'),
  ])
  if (g.error || r.error || !g.data) {
    etatBase.value = 'erreur'
    return
  }
  groupe.value = g.data
  rubriques.value = r.data
  etatBase.value = 'ok'
})
</script>

<template>
  <section class="banniere">
    <div class="conteneur banniere-contenu">
      <img :src="logo" alt="Logo Souffle De Vie — Chœur gospel" class="banniere-logo" />
      <h1>Le répertoire de chants<br /><span class="or">du chœur Souffle De Vie</span></h1>
      <p class="accroche">
        Retrouvez les chants du groupe et préparez les feuillets de messe.
      </p>
    </div>
  </section>

  <section class="conteneur grille">
    <div class="carte">
      <h2>Liaison avec la base</h2>
      <p v-if="etatBase === 'chargement'" class="doux">Vérification en cours…</p>
      <template v-else-if="etatBase === 'ok'">
        <p class="ok">✓ Connecté à la base du groupe « {{ groupe.nom }} »</p>
        <p class="doux">{{ rubriques.length }} moments de la messe enregistrés :</p>
        <ul class="pastilles">
          <li v-for="r in rubriques" :key="r.libelle">{{ r.libelle }}</li>
        </ul>
      </template>
      <p v-else class="ko">
        ✗ La base ne répond pas. Le script de création a-t-il bien été exécuté dans Supabase ?
      </p>
    </div>

    <div class="carte">
      <h2>Votre compte</h2>
      <p v-if="!session.pret" class="doux">Vérification en cours…</p>
      <template v-else-if="estConnecte">
        <p>Connecté avec <strong>{{ session.utilisateur.email }}</strong></p>
        <p v-if="estAdmin" class="ok">✓ Rôle : administrateur</p>
        <p v-else-if="session.membre" class="ok">✓ Rôle : contributeur</p>
        <p v-else class="ko">Ce compte n’est rattaché à aucun groupe.</p>
      </template>
      <template v-else>
        <p class="doux">Vous consultez le site en tant que visiteur.</p>
        <RouterLink to="/connexion" class="bouton bouton-or">Se connecter</RouterLink>
      </template>
    </div>
  </section>
</template>

<style scoped>
.banniere {
  background:
    radial-gradient(ellipse at top, rgba(201, 162, 74, 0.18), transparent 60%),
    var(--creme);
  padding: 32px 0 24px;
  text-align: center;
}
.banniere-logo {
  width: min(360px, 80vw);
  height: auto;
  mix-blend-mode: multiply;
}
.banniere h1 { font-size: clamp(26px, 5vw, 40px); margin-top: 8px; }
.or { color: var(--or-fonce); }
.accroche { color: var(--texte-doux); font-size: 18px; margin: 0 auto; max-width: 520px; }

.grille {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 20px;
  padding-top: 16px;
  padding-bottom: 32px;
}
.grille h2 { font-size: 22px; }
.doux { color: var(--texte-doux); }
.ok { color: var(--succes); font-weight: 600; }
.ko { color: var(--erreur); font-weight: 600; }

.pastilles {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pastilles li {
  background: var(--bleu-clair);
  color: var(--bleu-nuit);
  border-radius: 999px;
  padding: 3px 12px;
  font-size: 14px;
}
</style>
