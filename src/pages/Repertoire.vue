<script setup>
import { computed, onMounted } from 'vue'
import SelecteurVersion from '../components/SelecteurVersion.vue'
import { repertoire, filtres, chargerRepertoire, filtrerChants } from '../lib/repertoire.js'
import { lettreInitiale } from '../lib/texte.js'
import { version, voitTechnique } from '../lib/version.js'
import { estMembreActif } from '../lib/session.js'

onMounted(() => chargerRepertoire())

const resultats = computed(() => filtrerChants(repertoire.chants, filtres))

// Regroupement par lettre : [{ lettre: 'A', chants: [...] }, ...]
const groupes = computed(() => {
  const liste = []
  for (const chant of resultats.value) {
    const lettre = lettreInitiale(chant.titre)
    const dernier = liste[liste.length - 1]
    if (dernier?.lettre === lettre) dernier.chants.push(chant)
    else liste.push({ lettre, chants: [chant] })
  }
  return liste
})

const filtreActif = computed(() => filtres.recherche.trim() || filtres.rubriques.length)

// Noms des moments choisis (utile sur téléphone, où les pastilles défilent)
const nomsChoisis = computed(() =>
  repertoire.rubriques
    .filter((r) => filtres.rubriques.includes(r.id))
    .map((r) => r.libelle)
    .join(', ')
)

function basculer(id) {
  const i = filtres.rubriques.indexOf(id)
  if (i === -1) filtres.rubriques.push(id)
  else filtres.rubriques.splice(i, 1)
}

function toutEffacer() {
  filtres.recherche = ''
  filtres.rubriques.splice(0)
}

const nombre = (n) => (n > 1 ? `${n} chants` : `${n} chant`)
</script>

<template>
  <section class="tete">
    <div class="conteneur">
      <h1>Répertoire</h1>
      <RouterLink v-if="estMembreActif" to="/chants/nouveau" class="bouton bouton-or ajouter">+ Ajouter un chant</RouterLink>
      <SelecteurVersion />

      <div class="recherche">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        <input
          v-model="filtres.recherche"
          type="search"
          placeholder="Rechercher un titre ou des paroles…"
          aria-label="Rechercher un chant"
        />
      </div>

      <div class="pastilles" role="group" aria-label="Filtrer par moment de la messe">
        <button
          v-for="r in repertoire.rubriques"
          :key="r.id"
          type="button"
          :class="{ choisie: filtres.rubriques.includes(r.id) }"
          :aria-pressed="filtres.rubriques.includes(r.id)"
          @click="basculer(r.id)"
        >
          {{ r.libelle }}
        </button>
      </div>
    </div>
  </section>

  <section class="conteneur corps">
    <p v-if="repertoire.etat === 'chargement' || repertoire.etat === 'vide'" class="info">
      Chargement du répertoire…
    </p>

    <div v-else-if="repertoire.etat === 'erreur'" class="info erreur">
      Le répertoire n’a pas pu être chargé. Vérifiez votre connexion internet.
      <button class="bouton bouton-or" @click="chargerRepertoire({ forcer: true })">Réessayer</button>
    </div>

    <template v-else>
      <div class="compte">
        <span>
          {{ nombre(resultats.length) }}<template v-if="filtreActif"> sur {{ repertoire.chants.length }}</template>
          <strong v-if="nomsChoisis" class="choisis"> · {{ nomsChoisis }}</strong>
        </span>
        <button v-if="filtreActif" class="lien" @click="toutEffacer">Tout afficher</button>
      </div>

      <p v-if="!repertoire.chants.length" class="info">Le répertoire est encore vide.</p>
      <p v-else-if="!resultats.length" class="info">
        Aucun chant ne correspond.
        <button class="lien" @click="toutEffacer">Effacer la recherche et les filtres</button>
      </p>

      <div v-for="g in groupes" :key="g.lettre" class="groupe">
        <h2 class="lettre">{{ g.lettre }}</h2>
        <ul class="liste">
          <li v-for="chant in g.chants" :key="chant.id">
            <RouterLink :to="`/chants/${chant.id}`" class="chant">
              <span class="titre">{{ chant.titre }}</span>
              <span v-if="chant.incipit" class="incipit">{{ chant.incipit }}</span>
              <span class="details">
                <span v-for="r in chant.rubriques" :key="r.id" class="moment">{{ r.libelle }}</span>
                <span v-if="voitTechnique(version) && chant.tonalite" class="tonalite">♪ {{ chant.tonalite }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </div>
    </template>
  </section>
</template>

<style scoped>
.tete {
  background:
    radial-gradient(ellipse at top, rgba(201, 162, 74, 0.16), transparent 65%),
    var(--creme);
  padding: 28px 0 8px;
  text-align: center;
}
.tete h1 { font-size: clamp(28px, 5vw, 38px); margin-bottom: 14px; }
.tete .conteneur { position: relative; }
.ajouter { position: absolute; right: 20px; top: 0; }
@media (max-width: 700px) {
  .ajouter { position: static; margin-bottom: 14px; }
}

.recherche {
  position: relative;
  max-width: 560px;
  margin: 18px auto 14px;
}
.recherche svg {
  position: absolute;
  left: 16px;
  top: 50%;
  width: 20px;
  height: 20px;
  transform: translateY(-50%);
  fill: none;
  stroke: var(--texte-doux);
  stroke-width: 2;
  stroke-linecap: round;
}
.recherche input {
  width: 100%;
  min-height: 52px;
  padding: 12px 16px 12px 46px;
  border: 1.5px solid #d6d9e2;
  border-radius: 999px;
  font: 17px var(--police-texte);
  background: var(--blanc);
  box-shadow: var(--ombre);
}
.recherche input:focus {
  outline: none;
  border-color: var(--or);
  box-shadow: 0 0 0 3px rgba(201, 162, 74, 0.25);
}

.pastilles {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding-bottom: 8px;
}
.pastilles button {
  border: 1.5px solid #d6d9e2;
  background: var(--blanc);
  color: var(--bleu-nuit);
  font: 600 14px var(--police-texte);
  padding: 6px 14px;
  min-height: 36px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.15s;
}
.pastilles button:hover { border-color: var(--or); }
.pastilles button.choisie {
  background: var(--bleu-nuit);
  border-color: var(--bleu-nuit);
  color: var(--or-clair);
}

.corps { padding-bottom: 40px; }
.compte {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--texte-doux);
  font-size: 15px;
  padding: 12px 0 4px;
  border-bottom: 1px solid #e6e1d4;
}
.choisis { color: var(--bleu-nuit); font-weight: 600; }
.lien {
  flex-shrink: 0;
  background: none;
  border: none;
  color: var(--bleu);
  font: 600 15px var(--police-texte);
  text-decoration: underline;
  cursor: pointer;
  padding: 4px;
}
.info { text-align: center; color: var(--texte-doux); padding: 32px 0; }
.info.erreur { color: var(--erreur); display: flex; flex-direction: column; align-items: center; gap: 12px; }

.lettre {
  font-size: 22px;
  color: var(--or-fonce);
  margin: 22px 0 10px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.lettre::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, var(--or-clair), transparent); }

.liste {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
}
.chant {
  display: flex;
  flex-direction: column;
  gap: 2px;
  height: 100%;
  padding: 14px 18px;
  background: var(--blanc);
  border-radius: var(--rayon);
  border-left: 4px solid var(--or);
  box-shadow: 0 2px 10px rgba(15, 31, 75, 0.07);
  text-decoration: none;
  color: inherit;
  transition: transform 0.15s, box-shadow 0.15s;
}
.chant:hover { transform: translateY(-2px); box-shadow: var(--ombre); }
.titre { font-family: var(--police-titre); font-weight: 600; font-size: 19px; color: var(--bleu-nuit); }
.incipit { color: var(--texte-doux); font-style: italic; font-size: 15px; }
.details { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.moment {
  background: var(--bleu-clair);
  color: var(--bleu-nuit);
  border-radius: 999px;
  padding: 1px 10px;
  font-size: 13px;
}
.tonalite {
  background: rgba(233, 212, 156, 0.4);
  color: var(--or-fonce);
  border-radius: 999px;
  padding: 1px 10px;
  font-size: 13px;
  font-weight: 600;
}

@media (max-width: 600px) {
  .pastilles {
    flex-wrap: nowrap;
    justify-content: flex-start;
    overflow-x: auto;
    margin: 0 -20px;
    padding: 0 20px 10px;
    scrollbar-width: none;
  }
  .pastilles button { flex-shrink: 0; }
  .liste { grid-template-columns: 1fr; }
}
</style>
