<script setup>
import { computed } from 'vue'
import { VERSIONS, version } from '../lib/version.js'

const aide = computed(() => VERSIONS.find((v) => v.id === version.value)?.aide)
</script>

<template>
  <div class="selecteur">
    <div class="boutons" role="radiogroup" aria-label="Version d’affichage">
      <button
        v-for="v in VERSIONS"
        :key="v.id"
        type="button"
        role="radio"
        :aria-checked="version === v.id"
        :class="{ actif: version === v.id }"
        @click="version = v.id"
      >
        {{ v.libelle }}
      </button>
    </div>
    <p class="aide">{{ aide }}</p>
  </div>
</template>

<style scoped>
.selecteur { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.boutons {
  display: inline-flex;
  background: var(--blanc);
  border: 1.5px solid var(--or-clair);
  border-radius: 999px;
  padding: 4px;
  box-shadow: var(--ombre);
  max-width: 100%;
}
button {
  border: none;
  background: transparent;
  font: 600 15px var(--police-texte);
  color: var(--bleu-nuit);
  padding: 8px 16px;
  min-height: 40px;
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
  white-space: nowrap;
}
button:hover:not(.actif) { background: var(--bleu-clair); }
button.actif {
  background: linear-gradient(120deg, var(--bleu-nuit), var(--bleu));
  color: var(--or-clair);
}
.aide { margin: 0; font-size: 14px; color: var(--texte-doux); }

@media (max-width: 420px) {
  button { padding: 8px 11px; font-size: 14px; }
}
</style>
