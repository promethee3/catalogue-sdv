<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { session, estConnecte, estAdmin, estMembreActif, seDeconnecter, compterEnAttente } from './lib/session.js'
import { chargerGroupe, logoGroupe } from './lib/groupe.js'

const router = useRouter()
const route = useRoute()
const menuOuvert = ref(false)

onMounted(() => chargerGroupe())

// À chaque changement de page : le menu se referme et les compteurs sont mis à jour
watch(
  () => route.path,
  () => {
    menuOuvert.value = false
    if (session.pret && session.utilisateur) compterEnAttente()
  }
)

const prenom = computed(() => (session.membre?.nom_affiche || session.utilisateur?.email || '').split(/[\s@]/)[0])

async function deconnexion() {
  menuOuvert.value = false
  await seDeconnecter()
  router.push('/')
}
</script>

<template>
  <header class="entete">
    <div class="conteneur entete-contenu">
      <RouterLink to="/" class="marque">
        <span class="marque-logo"><img :src="logoGroupe" alt="" /></span>
        <span class="marque-texte">
          <span class="marque-nom">Catalogue SDV</span>
          <span class="marque-sous">Souffle De Vie · Chœur gospel</span>
        </span>
      </RouterLink>

      <nav v-if="session.pret" class="navigation">
        <template v-if="estConnecte">
          <button
            class="bouton bouton-discret bouton-menu"
            :aria-expanded="menuOuvert"
            aria-haspopup="true"
            @click="menuOuvert = !menuOuvert"
          >
            <span class="avatar" aria-hidden="true">{{ prenom.charAt(0).toUpperCase() }}</span>
            <span class="long">{{ prenom }}</span>
            <span v-if="session.enAttente" class="pastille" :aria-label="`${session.enAttente} à valider`">{{ session.enAttente }}</span>
            <span v-else-if="session.reponses" class="pastille" :aria-label="`${session.reponses} réponse(s) à vos propositions`">{{ session.reponses }}</span>
            <svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>
          </button>

          <div v-if="menuOuvert" class="voile" @click="menuOuvert = false" />
          <div v-if="menuOuvert" class="menu" role="menu">
            <p class="menu-qui">
              <strong>{{ session.membre?.nom_affiche || session.utilisateur.email }}</strong>
              <span>{{ estAdmin ? 'Administrateur' : session.membre?.actif ? 'Contributeur' : 'Accès suspendu' }}</span>
            </p>
            <RouterLink to="/repertoire" role="menuitem"><Icone nom="livre" /> Répertoire</RouterLink>
            <template v-if="estMembreActif">
              <RouterLink to="/celebrations" role="menuitem"><Icone nom="calendrier" /> Célébrations</RouterLink>
              <RouterLink to="/chants/nouveau" role="menuitem"><Icone nom="plus" /> Ajouter un chant</RouterLink>
              <RouterLink v-if="!estAdmin" to="/mes-propositions" role="menuitem">
                <Icone nom="propositions" /> Mes propositions
                <span v-if="session.reponses" class="pastille">{{ session.reponses }}</span>
              </RouterLink>
            </template>
            <template v-if="estAdmin">
              <p class="menu-section">Administration</p>
              <RouterLink to="/admin/a-valider" role="menuitem">
                <Icone nom="valider" /> À valider
                <span v-if="session.enAttente" class="pastille">{{ session.enAttente }}</span>
              </RouterLink>
              <RouterLink to="/admin/modeles" role="menuitem"><Icone nom="modeles" /> Modèles de célébration</RouterLink>
              <RouterLink to="/admin/images" role="menuitem"><Icone nom="image" /> Images de fête</RouterLink>
              <RouterLink to="/admin/comptes" role="menuitem"><Icone nom="comptes" /> Comptes</RouterLink>
              <RouterLink to="/admin/reglages" role="menuitem"><Icone nom="reglages" /> Réglages du groupe</RouterLink>
            </template>
            <hr />
            <RouterLink to="/mon-compte" role="menuitem"><Icone nom="cle" /> Mon compte</RouterLink>
            <button role="menuitem" @click="deconnexion"><Icone nom="sortie" /> Se déconnecter</button>
          </div>
        </template>
        <RouterLink v-else to="/connexion" class="bouton bouton-discret">
          <span class="long">Se connecter</span><span class="court">Connexion</span>
        </RouterLink>
      </nav>
    </div>
  </header>

  <main>
    <!-- La clé recharge la page quand on passe directement d’une célébration (ou d’un chant) à une autre -->
    <RouterView :key="$route.path" />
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
.navigation { position: relative; display: flex; align-items: center; gap: 10px; }

.bouton-menu { padding: 6px 14px 6px 6px; gap: 8px; }
.bouton-menu .chevron { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--or-clair);
  color: var(--bleu-nuit);
  font-family: var(--police-titre);
  font-weight: 700;
}
.pastille {
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  background: #d9534f;
  color: var(--blanc);
  font-size: 13px;
  font-weight: 700;
  display: inline-grid;
  place-items: center;
}

.voile { position: fixed; inset: 0; z-index: 20; }
.menu {
  position: absolute;
  right: 0;
  top: calc(100% + 10px);
  z-index: 21;
  width: 270px;
  background: var(--blanc);
  border-radius: var(--rayon);
  box-shadow: 0 12px 40px rgba(15, 31, 75, 0.25);
  border-top: 3px solid var(--or);
  padding: 8px;
  display: flex;
  flex-direction: column;
}
.menu-qui {
  margin: 4px 8px 8px;
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}
.menu-qui strong { color: var(--bleu-nuit); }
.menu-qui span { font-size: 13px; color: var(--or-fonce); font-weight: 600; }
.menu-section {
  margin: 10px 10px 4px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--texte-doux);
  font-weight: 700;
}
.menu a, .menu button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  color: var(--texte);
  text-decoration: none;
  font: 16px var(--police-texte);
  background: none;
  border: none;
  text-align: left;
  cursor: pointer;
}
.menu .icone { color: var(--or-fonce); width: 19px; height: 19px; }
.menu a:hover, .menu button:hover { background: var(--bleu-clair); }
.menu a.router-link-exact-active { background: rgba(233, 212, 156, 0.3); font-weight: 600; }
.menu .pastille { margin-left: auto; }
.menu hr { border: none; border-top: 1px solid #ece6d6; margin: 6px 4px; }

main { min-height: calc(100vh - 140px); }

.pied {
  text-align: center;
  padding: 24px 0;
  font-size: 14px;
  color: var(--texte-doux);
}

@media (max-width: 480px) {
  .marque-sous, .long { display: none; }
  .court { display: inline; }
  .marque-nom { font-size: 18px; }
  .bouton-discret { padding: 8px 14px; font-size: 15px; }
  .bouton-menu { padding: 5px 10px 5px 5px; }
  .menu { position: fixed; left: 12px; right: 12px; top: 76px; width: auto; }
}
</style>
