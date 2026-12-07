<script setup>
// Affiche les blocs de paroles comme sur les feuilles du groupe :
// refrain en gras précédé de « R/ », couplets numérotés « 1) ».
defineProps({ blocs: { type: Array, required: true } })

const etiquette = (bloc) =>
  bloc.type === 'refrain'
    ? bloc.label ? `R${bloc.label}/` : 'R/'
    : bloc.label ? `${bloc.label})` : ''
</script>

<template>
  <div class="paroles">
    <p v-for="(bloc, i) in blocs" :key="i" :class="['bloc', bloc.type]">
      <span v-if="etiquette(bloc)" class="etiquette">{{ etiquette(bloc) }}</span>
      <span class="texte">{{ bloc.texte }}</span>
    </p>
    <p v-if="!blocs.length" class="vide">Paroles non encore saisies.</p>
  </div>
</template>

<style scoped>
.paroles { font-size: 18px; line-height: 1.65; }
.bloc {
  display: grid;
  grid-template-columns: 2.6em 1fr;
  margin: 0 0 14px;
}
.etiquette { color: var(--or-fonce); font-weight: 700; }
.texte { white-space: pre-line; }
.refrain {
  font-weight: 700;
  color: var(--bleu-nuit);
  background: linear-gradient(90deg, rgba(233, 212, 156, 0.28), transparent);
  border-left: 3px solid var(--or);
  padding: 6px 10px 6px 0;
  margin-left: -13px;
  padding-left: 10px;
  border-radius: 0 8px 8px 0;
}
.vide { color: var(--texte-doux); font-style: italic; }

@media (max-width: 480px) {
  .paroles { font-size: 17px; }
  .bloc { grid-template-columns: 2.2em 1fr; }
}
</style>
