<script setup>
// Aperçu du livret : dessine exactement les mêmes éléments que le PDF,
// feuille par feuille, dans l'ordre d'impression.
import { computed, ref } from 'vue'
import { POLICES } from '../lib/feuillet/polices.js'

const props = defineProps({
  livret: { type: Object, required: true },
  logoUrl: { type: String, default: '' },
})

const feuilles = computed(() => {
  const parNumero = new Map(props.livret.pages.map((p) => [p.numero, p]))
  return [
    { nom: 'Recto — l’extérieur du livret', pages: [parNumero.get(4), parNumero.get(1)] },
    { nom: 'Verso — l’intérieur du livret', pages: [parNumero.get(2), parNumero.get(3)] },
  ]
})

const agrandi = ref(false)

const famille = (police) => `'${POLICES[police].famille}'`

function etat(page) {
  if (page.numero === 4) return page.depasse ? 'trop' : page.remplissage > 0.97 ? 'plein' : 'ok'
  if (page.numero === 3 && props.livret.lignesEnTrop > 0) return 'trop'
  return page.remplissage > 0.97 ? 'plein' : 'ok'
}
const pourcentage = (page) => Math.min(100, Math.round(page.remplissage * 100))
</script>

<template>
  <div :class="['apercu', { agrandi }]">
    <button class="bouton bouton-clair bouton-petit loupe" @click="agrandi = !agrandi">{{ agrandi ? 'Réduire l’aperçu' : '🔍 Agrandir l’aperçu' }}</button>
    <figure v-for="f in feuilles" :key="f.nom" class="feuille">
      <figcaption>{{ f.nom }}</figcaption>
      <div class="defile">
      <svg
        :viewBox="`0 0 ${livret.largeurPage * 2} ${livret.hauteur}`"
        class="papier"
        role="img"
        :aria-label="f.nom"
      >
        <rect x="0" y="0" :width="livret.largeurPage * 2" :height="livret.hauteur" fill="#fff" />
        <line :x1="livret.largeurPage" y1="0" :x2="livret.largeurPage" :y2="livret.hauteur" stroke="#e4e0d4" stroke-dasharray="4 4" />
        <g v-for="(page, cote) in f.pages" :key="page.numero" :transform="`translate(${cote * livret.largeurPage} 0)`">
          <template v-for="(op, i) in page.ops" :key="i">
            <text
              v-if="op.type === 'texte'"
              :x="op.x" :y="op.y" :font-size="op.taille" :fill="op.couleur"
              :style="{ fontFamily: famille(op.police) }"
              xml:space="preserve"
            >{{ op.texte }}</text>
            <line v-else-if="op.type === 'ligne'" :x1="op.x1" :y1="op.y1" :x2="op.x2" :y2="op.y2" :stroke="op.couleur" :stroke-width="op.epaisseur" />
            <rect
              v-else-if="op.type === 'cadre'"
              :x="op.x" :y="op.y" :width="op.l" :height="op.h"
              fill="none" stroke="#9c7a2c" stroke-width="0.9" stroke-dasharray="0.1 2.6" stroke-linecap="round"
            />
            <image v-else-if="op.type === 'image' && logoUrl" :href="logoUrl" :x="op.x" :y="op.y" :width="op.l" :height="op.h" preserveAspectRatio="xMidYMid meet" />
          </template>
          <text :x="livret.largeurPage / 2" :y="livret.hauteur - 7" text-anchor="middle" font-size="7" fill="#b8b2a2" class="numero">page {{ page.numero }}</text>
        </g>
      </svg>
      </div>
      <div class="jauges">
        <div v-for="page in f.pages" :key="page.numero" :class="['jauge', etat(page)]">
          <span class="libelle">Page {{ page.numero }}</span>
          <span class="barre"><span :style="{ width: pourcentage(page) + '%' }" /></span>
          <span class="valeur">{{ etat(page) === 'trop' ? 'déborde' : pourcentage(page) + ' %' }}</span>
        </div>
      </div>
    </figure>
  </div>
</template>

<style scoped>
.apercu { display: flex; flex-direction: column; gap: 22px; }
.feuille { margin: 0; }
.loupe { align-self: flex-end; }
.defile { overflow-x: auto; padding: 2px 2px 10px; }
.agrandi .papier { width: 1100px; max-width: none; }
figcaption { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--texte-doux); margin-bottom: 6px; }
.papier {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 4px;
  box-shadow: 0 6px 24px rgba(15, 31, 75, 0.16), 0 0 0 1px rgba(15, 31, 75, 0.06);
  font-kerning: none;
  font-variant-ligatures: none;
}
.numero { font-family: var(--police-texte); }
.jauges { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 8px; }
.jauge { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--texte-doux); }
.jauge .libelle { font-weight: 600; white-space: nowrap; }
.barre { flex: 1; height: 7px; border-radius: 99px; background: #ece6d6; overflow: hidden; }
.barre span { display: block; height: 100%; background: #3c8a5a; border-radius: 99px; }
.jauge.plein .barre span { background: var(--or); }
.jauge.trop .barre span { background: #d9534f; width: 100% !important; }
.jauge.trop { color: #b52b27; font-weight: 700; }
.valeur { min-width: 52px; text-align: right; }
</style>
