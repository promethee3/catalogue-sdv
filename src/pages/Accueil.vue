<script setup>
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { groupe, logoGroupe } from '../lib/groupe.js'
import { repertoire, filtres, chargerRepertoire } from '../lib/repertoire.js'
import { session, estConnecte, estAdmin, estMembreActif } from '../lib/session.js'

const router = useRouter()

onMounted(() => chargerRepertoire())

const nombreChants = computed(() => (repertoire.etat === 'pret' ? repertoire.chants.length : null))
const prenom = computed(() => (session.membre?.nom_affiche || '').split(' ')[0])
const contacts = computed(() => groupe.donnees?.contacts?.trim())

// La recherche de l'accueil ouvre le répertoire avec le mot déjà saisi
function rechercher(e) {
  const mot = new FormData(e.target).get('mot')?.toString().trim() ?? ''
  filtres.recherche = mot
  filtres.rubriques.splice(0)
  router.push('/repertoire')
}

const POINTS = [
  {
    icone: 'livre',
    titre: 'Le répertoire',
    texte: 'Tous les chants du chœur, classés par moment de la messe, avec leurs paroles complètes.',
  },
  {
    icone: 'partition',
    titre: 'Pour les choristes et musiciens',
    texte: 'Liens vers les partitions et les enregistrements, tonalité et tempo de chaque chant.',
  },
  {
    icone: 'feuillet',
    titre: 'Les feuillets de messe',
    texte: 'Chaque célébration a son feuillet, prêt à imprimer ou à partager sur WhatsApp.',
  },
]
</script>

<template>
  <section class="banniere">
    <div class="conteneur banniere-contenu">
      <div class="logo"><img :src="logoGroupe" alt="Logo SDV Souffle De Vie" /></div>
      <p class="surtitre">Chœur gospel · Burkina Faso</p>
      <h1>Bienvenue au chœur<br />SDV Souffle De Vie</h1>
      <p class="intro">
        Retrouvez ici les chants que nous interprétons pendant la messe :
        les paroles pour prier avec nous, et tout le nécessaire pour les répéter.
      </p>

      <form class="recherche" role="search" @submit.prevent="rechercher">
        <Icone nom="chercher" />
        <input name="mot" type="search" placeholder="Chercher un chant, un mot des paroles…" aria-label="Chercher un chant" />
        <button class="bouton bouton-or" type="submit">Chercher</button>
      </form>

      <RouterLink to="/repertoire" class="lien-repertoire">
        Parcourir tout le répertoire<template v-if="nombreChants"> ({{ nombreChants }} chants)</template>
        <Icone nom="suite" />
      </RouterLink>
    </div>
  </section>

  <section class="conteneur points">
    <article v-for="p in POINTS" :key="p.titre" class="point">
      <span class="point-icone"><Icone :nom="p.icone" /></span>
      <h2>{{ p.titre }}</h2>
      <p>{{ p.texte }}</p>
    </article>
  </section>

  <section class="conteneur">
    <div v-if="!session.pret" class="espace espace-vide" />

    <div v-else-if="estConnecte && estMembreActif" class="espace">
      <div>
        <p class="espace-surtitre">Espace des membres</p>
        <h2>Bonjour{{ prenom ? ` ${prenom}` : '' }}</h2>
        <p>Que souhaitez-vous faire aujourd’hui ?</p>
      </div>
      <div class="espace-actions">
        <RouterLink to="/celebrations" class="bouton bouton-or"><Icone nom="calendrier" /> Préparer une célébration</RouterLink>
        <RouterLink to="/chants/nouveau" class="bouton bouton-discret"><Icone nom="plus" /> Ajouter un chant</RouterLink>
        <RouterLink v-if="estAdmin" to="/admin/a-valider" class="bouton bouton-discret">
          <Icone nom="valider" /> Propositions à valider
          <span v-if="session.enAttente" class="pastille">{{ session.enAttente }}</span>
        </RouterLink>
      </div>
    </div>

    <div v-else-if="!estConnecte" class="espace">
      <div>
        <p class="espace-surtitre">Espace des membres</p>
        <h2>Vous chantez ou jouez dans le chœur ?</h2>
        <p>
          Connectez-vous pour proposer de nouveaux chants, corriger des paroles
          et préparer les célébrations et leurs feuillets.
        </p>
        <p class="note">Les comptes sont créés par le responsable du chœur.</p>
      </div>
      <div class="espace-actions">
        <RouterLink to="/connexion" class="bouton bouton-or"><Icone nom="connexion" /> Se connecter</RouterLink>
      </div>
    </div>
  </section>

  <section v-if="contacts" class="conteneur contacts">
    <h2>Nous contacter</h2>
    <p>{{ contacts }}</p>
  </section>
</template>

<style scoped>
.banniere {
  background:
    radial-gradient(ellipse at 50% 0%, rgba(201, 162, 74, 0.28), transparent 60%),
    linear-gradient(160deg, var(--bleu-nuit), var(--bleu) 70%);
  color: #e9edf7;
  text-align: center;
  padding: 44px 0 56px;
}
.banniere-contenu { display: flex; flex-direction: column; align-items: center; }
.logo {
  width: 112px;
  height: 112px;
  border-radius: 50%;
  background: var(--blanc);
  display: grid;
  place-items: center;
  overflow: hidden;
  box-shadow: 0 0 0 3px var(--or), 0 10px 30px rgba(0, 0, 0, 0.3);
  margin-bottom: 20px;
}
.logo img { width: 150%; height: auto; }
.surtitre {
  margin: 0 0 8px;
  color: var(--or-clair);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
h1 {
  color: var(--blanc);
  font-size: clamp(30px, 6vw, 46px);
  margin-bottom: 14px;
}
.intro { max-width: 560px; margin: 0 0 28px; font-size: 18px; color: #d3daec; }

.recherche {
  width: 100%;
  max-width: 580px;
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--blanc);
  border-radius: 999px;
  padding: 6px 6px 6px 18px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
  color: var(--texte-doux);
}
.recherche .icone { width: 20px; height: 20px; }
.recherche input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  font: 17px var(--police-texte);
  color: var(--texte);
  background: transparent;
  padding: 8px 0;
}
.recherche .bouton { flex: none; }
.lien-repertoire {
  margin-top: 18px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--or-clair);
  font-weight: 600;
  text-decoration: none;
}
.lien-repertoire:hover { text-decoration: underline; }

.points {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin-top: -28px;
}
.point {
  background: var(--blanc);
  border-radius: var(--rayon);
  box-shadow: var(--ombre);
  padding: 22px;
}
.point-icone {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(233, 212, 156, 0.35);
  color: var(--or-fonce);
  display: grid;
  place-items: center;
  margin-bottom: 12px;
}
.point-icone .icone { width: 24px; height: 24px; }
.point h2 { font-size: 20px; margin-bottom: 6px; }
.point p { margin: 0; color: var(--texte-doux); font-size: 16px; }

.espace {
  margin-top: 36px;
  border: 1.5px solid var(--or-clair);
  border-radius: var(--rayon);
  background: linear-gradient(120deg, rgba(233, 212, 156, 0.2), var(--blanc));
  padding: 26px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}
.espace-vide { min-height: 120px; border-color: transparent; background: none; }
.espace > div:first-child { flex: 1 1 320px; }
.espace-surtitre {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--or-fonce);
}
.espace h2 { font-size: 24px; margin-bottom: 6px; }
.espace p { margin: 0 0 6px; color: var(--texte); }
.espace .note { font-size: 14px; color: var(--texte-doux); }
.espace-actions { display: flex; flex-direction: column; gap: 10px; }
.espace-actions .bouton { gap: 8px; justify-content: flex-start; }
.espace-actions .bouton-discret { color: var(--bleu-nuit); border-color: var(--or-clair); }
.espace-actions .pastille { margin-left: auto; background: var(--erreur); color: var(--blanc); border-radius: 999px; font-size: 12px; font-weight: 700; padding: 1px 8px; }

.contacts { margin-top: 36px; text-align: center; }
.contacts h2 { font-size: 20px; }
.contacts p { white-space: pre-line; color: var(--texte-doux); margin: 0; }

@media (max-width: 760px) {
  .banniere { padding: 32px 0 48px; }
  .logo { width: 92px; height: 92px; }
  .intro { font-size: 17px; }
  .points { grid-template-columns: 1fr; gap: 14px; }
  .point { display: grid; grid-template-columns: auto 1fr; column-gap: 14px; padding: 18px; }
  .point-icone { grid-row: span 2; margin: 0; }
  .espace { padding: 22px 20px; }
  .espace-actions { width: 100%; }
  .espace-actions .bouton { justify-content: center; }
}
@media (max-width: 420px) {
  .recherche .bouton { padding-left: 14px; padding-right: 14px; }
}
</style>
