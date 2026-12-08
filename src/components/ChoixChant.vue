<script setup>
// Fenêtre de choix d'un chant du répertoire pour un moment de la messe
import { computed, nextTick, onMounted, ref } from 'vue'
import { repertoire, filtrerChants } from '../lib/repertoire.js'

const props = defineProps({
  rubriqueId: { type: String, default: null },
  libelle: { type: String, default: '' },
  dejaChoisis: { type: Array, default: () => [] }, // identifiants
})
const emit = defineEmits(['choisir', 'fermer'])

const recherche = ref('')
const seulementMoment = ref(!!props.rubriqueId)
const champ = ref(null)

onMounted(async () => {
  await nextTick()
  champ.value?.focus()
})

const resultats = computed(() =>
  filtrerChants(repertoire.chants, {
    recherche: recherche.value,
    rubriques: seulementMoment.value && props.rubriqueId ? [props.rubriqueId] : [],
  })
)
</script>

<template>
  <div class="fond" @click.self="emit('fermer')">
    <div class="fenetre" role="dialog" aria-modal="true" :aria-label="`Choisir un chant — ${libelle}`" @keydown.esc="emit('fermer')">
      <header>
        <h2>Choisir un chant <span v-if="libelle">· {{ libelle }}</span></h2>
        <button class="fermer" aria-label="Fermer" @click="emit('fermer')">✕</button>
      </header>
      <input ref="champ" v-model="recherche" type="search" class="recherche" placeholder="Rechercher un titre ou des paroles…" />
      <label v-if="rubriqueId" class="filtre">
        <input v-model="seulementMoment" type="checkbox" />
        Seulement les chants classés « {{ libelle }} »
      </label>

      <ul class="resultats">
        <li v-for="c in resultats" :key="c.id">
          <button :class="{ deja: dejaChoisis.includes(c.id) }" @click="emit('choisir', c)">
            <span class="titre">{{ c.titre }}</span>
            <span v-if="c.incipit" class="incipit">{{ c.incipit }}</span>
            <span class="moments">{{ c.rubriques.map((r) => r.libelle).join(' · ') }}</span>
            <span v-if="dejaChoisis.includes(c.id)" class="badge">Déjà choisi</span>
          </button>
        </li>
        <li v-if="!resultats.length" class="aucun">
          Aucun chant trouvé.
          <button v-if="seulementMoment" class="lien" @click="seulementMoment = false">Chercher dans tout le répertoire</button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.fond {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(15, 31, 75, 0.45);
  display: grid;
  place-items: center;
  padding: 16px;
}
.fenetre {
  width: 100%;
  max-width: 560px;
  max-height: min(720px, calc(100vh - 32px));
  background: var(--creme);
  border-radius: var(--rayon);
  border-top: 4px solid var(--or);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
  padding: 18px;
  gap: 10px;
}
header { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
h2 { font-size: 21px; margin: 0; }
h2 span { color: var(--or-fonce); }
.fermer { border: none; background: none; font-size: 20px; cursor: pointer; color: var(--texte-doux); padding: 6px; }
.recherche {
  min-height: 48px;
  padding: 10px 16px;
  border: 1.5px solid #d6d9e2;
  border-radius: 999px;
  font: 17px var(--police-texte);
}
.recherche:focus { outline: none; border-color: var(--or); box-shadow: 0 0 0 3px rgba(201, 162, 74, 0.25); }
.filtre { display: flex; gap: 8px; align-items: center; font-size: 15px; color: var(--texte-doux); cursor: pointer; }
.filtre input { accent-color: var(--or); width: 18px; height: 18px; }
.resultats { list-style: none; margin: 0; padding: 0; overflow: auto; display: flex; flex-direction: column; gap: 8px; }
.resultats button:not(.lien) {
  width: 100%;
  text-align: left;
  display: flex;
  flex-direction: column;
  background: var(--blanc);
  border: 1px solid #ece6d6;
  border-left: 4px solid var(--or);
  border-radius: 10px;
  padding: 10px 14px;
  cursor: pointer;
  font: inherit;
  position: relative;
}
.resultats button:hover { border-color: var(--or); }
.resultats button.deja { opacity: 0.6; }
.titre { font-family: var(--police-titre); font-weight: 600; font-size: 17px; color: var(--bleu-nuit); }
.incipit { font-style: italic; color: var(--texte-doux); font-size: 14px; }
.moments { font-size: 13px; color: var(--or-fonce); margin-top: 2px; }
.badge { position: absolute; right: 10px; top: 10px; font-size: 12px; font-weight: 700; color: var(--succes); }
.aucun { color: var(--texte-doux); text-align: center; padding: 20px 0; }
.lien { background: none; border: none; color: var(--bleu); text-decoration: underline; cursor: pointer; font: 600 15px var(--police-texte); }
</style>
