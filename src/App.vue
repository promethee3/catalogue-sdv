<script setup>
import { useRouter } from 'vue-router'
import { session, estConnecte, estAdmin, seDeconnecter } from './lib/session.js'

const router = useRouter()
const logo = `${import.meta.env.BASE_URL}logo.png`

async function deconnexion() {
  await seDeconnecter()
  router.push('/')
}
</script>

<template>
  <header class="entete">
    <div class="conteneur entete-contenu">
      <RouterLink to="/" class="marque">
        <span class="marque-logo"><img :src="logo" alt="" /></span>
        <span class="marque-texte">
          <span class="marque-nom">Catalogue SDV</span>
          <span class="marque-sous">Souffle De Vie · Chœur gospel</span>
        </span>
      </RouterLink>

      <nav v-if="session.pret" class="navigation">
        <span v-if="estConnecte && session.membre" class="role">
          {{ estAdmin ? 'Administrateur' : 'Contributeur' }}
        </span>
        <button v-if="estConnecte" class="bouton bouton-discret" @click="deconnexion">
          <span class="long">Se déconnecter</span><span class="court">Déconnexion</span>
        </button>
        <RouterLink v-else to="/connexion" class="bouton bouton-discret">
          <span class="long">Se connecter</span><span class="court">Connexion</span>
        </RouterLink>
      </nav>
    </div>
  </header>

  <main>
    <RouterView />
  </main>

  <footer class="pied">
    <div class="conteneur">SDV Souffle De Vie — Espérance et renaissance</div>
  </footer>
</template>

<style scoped>
.entete {
  background: linear-gradient(120deg, var(--bleu-nuit), var(--bleu));
  border-bottom: 3px solid var(--or);
  position: sticky;
  top: 0;
  z-index: 10;
}
.entete-contenu {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 68px;
}
.marque {
  display: flex;
  align-items: center;
  gap: 12px;
  text-decoration: none;
}
.marque-logo {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--blanc);
  display: grid;
  place-items: center;
  overflow: hidden;
  box-shadow: 0 0 0 2px var(--or);
  flex-shrink: 0;
}
.marque-logo img { width: 150%; height: auto; }
.marque-texte { display: flex; flex-direction: column; line-height: 1.15; }
.marque-nom {
  font-family: var(--police-titre);
  font-weight: 700;
  font-size: 20px;
  color: var(--blanc);
}
.marque-sous { font-size: 13px; color: var(--or-clair); letter-spacing: 0.03em; }

.court { display: none; }
.marque-nom, .bouton-discret { white-space: nowrap; }
.navigation { display: flex; align-items: center; gap: 10px; }
.role {
  font-size: 13px;
  font-weight: 600;
  color: var(--bleu-nuit);
  background: var(--or-clair);
  border-radius: 999px;
  padding: 3px 10px;
}

main { min-height: calc(100vh - 140px); }

.pied {
  text-align: center;
  padding: 24px 0;
  font-size: 14px;
  color: var(--texte-doux);
}

@media (max-width: 480px) {
  .marque-sous, .role, .long { display: none; }
  .court { display: inline; }
  .marque-nom { font-size: 18px; }
  .bouton-discret { padding: 8px 14px; font-size: 15px; }
}
</style>
