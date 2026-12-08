<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Paroles from '../components/Paroles.vue'
import SelecteurVersion from '../components/SelecteurVersion.vue'
import { repertoire, chargerRepertoire } from '../lib/repertoire.js'
import { version, voitLiens, voitTechnique } from '../lib/version.js'
import { estAdmin, estMembreActif } from '../lib/session.js'

const route = useRoute()
const router = useRouter()

onMounted(() => chargerRepertoire())

const chant = computed(() => repertoire.chants.find((c) => c.id === route.params.id))

const liens = computed(() =>
  [
    { cle: 'lien_partition', libelle: 'Partition', icone: 'partition' },
    { cle: 'lien_audio', libelle: 'Audio', icone: 'audio' },
    { cle: 'lien_video', libelle: 'Vidéo', icone: 'video' },
  ].filter((l) => chant.value?.[l.cle])
)

const technique = computed(() =>
  [
    { cle: 'tonalite', libelle: 'Tonalité habituelle' },
    { cle: 'tonalite_alt', libelle: 'Tonalité alternative' },
    { cle: 'rythme', libelle: 'Rythme / tempo' },
    { cle: 'style', libelle: 'Style' },
  ].filter((t) => chant.value?.[t.cle])
)

function retour() {
  if (window.history.state?.back) router.back()
  else router.push('/repertoire')
}

// Partager le lien du chant (WhatsApp, SMS…) ou, à défaut, le copier
const partage = ref('')
async function partager() {
  const url = window.location.href
  if (navigator.share) {
    try { await navigator.share({ title: chant.value.titre, url }) } catch { /* annulé */ }
    return
  }
  try {
    await navigator.clipboard.writeText(url)
    partage.value = 'Lien copié !'
  } catch {
    partage.value = url
  }
  setTimeout(() => (partage.value = ''), 3000)
}
</script>

<template>
  <section class="conteneur page">
    <div class="barre">
      <button class="retour" @click="retour"><Icone nom="fleche" /> Répertoire</button>
      <SelecteurVersion />
    </div>

    <p v-if="route.query.enregistre" class="message-succes">✓ Le chant a été enregistré et publié.</p>

    <p v-if="repertoire.etat !== 'pret' && repertoire.etat !== 'erreur'" class="info">Chargement…</p>
    <p v-else-if="repertoire.etat === 'erreur'" class="info">
      Le chant n’a pas pu être chargé. Vérifiez votre connexion internet.
    </p>
    <p v-else-if="!chant" class="info">
      Ce chant n’existe pas ou n’est plus disponible.
      <RouterLink to="/repertoire">Retour au répertoire</RouterLink>
    </p>

    <article v-else class="carte fiche">
      <header class="entete">
        <div class="moments">
          <span v-for="r in chant.rubriques" :key="r.id">{{ r.libelle }}</span>
        </div>
        <h1>{{ chant.titre }}</h1>
        <p v-if="chant.incipit" class="incipit">{{ chant.incipit }}</p>
        <p v-if="chant.auteur" class="auteur">{{ chant.auteur }}</p>
      </header>

      <div v-if="voitLiens(version) && liens.length" class="medias">
        <a
          v-for="l in liens"
          :key="l.cle"
          :href="chant[l.cle]"
          target="_blank"
          rel="noopener noreferrer"
          class="bouton bouton-media"
        >
          <Icone :nom="l.icone" /> {{ l.libelle }}
        </a>
      </div>

      <dl v-if="voitTechnique(version)" class="technique">
        <template v-if="technique.length">
          <div v-for="t in technique" :key="t.cle">
            <dt>{{ t.libelle }}</dt>
            <dd>{{ chant[t.cle] }}</dd>
          </div>
        </template>
        <p v-else class="vide">Informations techniques non encore renseignées.</p>
      </dl>

      <Paroles :blocs="chant.paroles" />

      <footer class="pied-fiche">
        <button class="bouton bouton-partage" @click="partager">Partager ce chant</button>
        <RouterLink v-if="estMembreActif" :to="`/chants/${chant.id}/modifier`" class="bouton bouton-clair">
          <Icone nom="crayon" /> {{ estAdmin ? 'Modifier' : 'Proposer une modification' }}
        </RouterLink>
        <span v-if="partage" class="partage">{{ partage }}</span>
      </footer>
    </article>
  </section>
</template>

<style scoped>
.page { padding-top: 20px; padding-bottom: 40px; max-width: 820px; }
.barre {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
}
.retour {
  background: none;
  border: none;
  font: 600 16px var(--police-texte);
  color: var(--bleu);
  cursor: pointer;
  padding: 10px 0;
}
.info { text-align: center; color: var(--texte-doux); padding: 40px 0; }

.fiche { padding: 28px 32px; }
.entete { margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid #ece6d6; }
.moments { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.moments span {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--or-fonce);
  border: 1px solid var(--or-clair);
  border-radius: 999px;
  padding: 2px 10px;
}
.entete h1 { font-size: clamp(26px, 5vw, 34px); margin-bottom: 4px; }
.incipit { font-style: italic; color: var(--texte-doux); margin: 0; font-size: 18px; }
.auteur { margin: 6px 0 0; color: var(--texte-doux); font-size: 15px; }

.medias { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 20px; }
.bouton-media {
  background: var(--bleu-nuit);
  color: var(--or-clair);
}
.bouton-media:hover { background: var(--bleu); }

.technique {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
  margin: 0 0 22px;
  padding: 14px 16px;
  background: rgba(233, 212, 156, 0.18);
  border: 1px solid var(--or-clair);
  border-radius: 12px;
}
.technique dt { font-size: 13px; color: var(--texte-doux); }
.technique dd { margin: 0; font-weight: 600; color: var(--bleu-nuit); }
.technique .vide { margin: 0; color: var(--texte-doux); font-style: italic; grid-column: 1 / -1; }

.pied-fiche {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #ece6d6;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.bouton-partage { background: var(--bleu-clair); color: var(--bleu-nuit); }
.bouton-partage:hover { background: #dbe3f4; }
.partage { color: var(--succes); font-weight: 600; word-break: break-all; }

@media (max-width: 600px) {
  .barre { flex-direction: column; align-items: stretch; }
  .retour { align-self: flex-start; padding: 4px 0; }
  .fiche { padding: 22px 20px; }
}
</style>
