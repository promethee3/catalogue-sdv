<script setup>
// Petites icônes au trait, toutes dans le même style (prennent la couleur du texte).
// Usage : <Icone nom="calendrier" />
const props = defineProps({ nom: { type: String, required: true } })

const DESSINS = {
  livre: 'M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5C4.7 19 4 18.3 4 17.5Z M20 5.5C20 4.7 19.3 4 18.5 4H13v15h5.5c.8 0 1.5-.7 1.5-1.5Z M11 19c0 .6.4 1 1 1s1-.4 1-1',
  calendrier: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z M4 10h16 M8 4v4 M16 4v4',
  plus: 'M12 5v14 M5 12h14',
  chercher: 'M11 18.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z M20.5 20.5l-4.2-4.2',
  propositions: 'M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 6 20V4a.5.5 0 0 1 .5-.5Z M14 3.5V8h4 M9 13h6 M9 16.5h4',
  valider: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z M8.5 12.2l2.4 2.4 4.6-4.8',
  modeles: 'M12 3.5l8.5 4.5-8.5 4.5L3.5 8Z M3.5 12l8.5 4.5 8.5-4.5 M3.5 16l8.5 4.5 8.5-4.5',
  image: 'M5 4.5h14a.5.5 0 0 1 .5.5v14a.5.5 0 0 1-.5.5H5a.5.5 0 0 1-.5-.5V5a.5.5 0 0 1 .5-.5Z M4.5 16l4.5-4.5 4 4 2.5-2.5 4 4 M15.5 9.2a1.2 1.2 0 1 0 0-.01',
  comptes: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18 14.8c2 .7 3.2 2.5 3.5 5.2',
  reglages: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 4.5v5 M9 14.5v5',
  cle: 'M8 15.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M12 11.5h8.5 M17.5 11.5v3 M20.5 11.5v2',
  sortie: 'M10 4.5H5.5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1H10 M14.5 8l4 4-4 4 M18.5 12H9',
  coller: 'M9 4.5H6.5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-14a1 1 0 0 0-1-1H15 M9.5 3h5a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.5.5h-5a.5.5 0 0 1-.5-.5v-2a.5.5 0 0 1 .5-.5Z M9 11h6 M9 15h4',
  couleur: 'M12 3.5a8.5 8.5 0 0 0 0 17c1.1 0 1.6-.8 1.3-1.7-.4-1.1.3-2.3 1.5-2.3H17a3.5 3.5 0 0 0 3.5-3.5c0-5.2-3.8-9.5-8.5-9.5Z M7.5 12.2h.01 M9.5 8h.01 M14.5 8h.01',
  noir: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z M12 3.5v17 M12 7h4.5 M12 11h7.5 M12 15h6',
  agrandir: 'M14.5 4.5h5v5 M19.5 4.5l-6 6 M9.5 19.5h-5v-5 M4.5 19.5l6-6',
  reduire: 'M19.5 9.5h-5v-5 M14.5 9.5l5.5-5.5 M4.5 14.5h5v5 M9.5 14.5 4 20',
  document: 'M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 6 20V4a.5.5 0 0 1 .5-.5Z M14 3.5V8h4',
  crayon: 'M15.5 5l3.5 3.5L9 18.5l-4.5 1 1-4.5Z M13.5 7l3.5 3.5',
  ajuster: 'M5 19l9.5-9.5 M12.5 7.5l2 2 M17.5 3.5v3 M16 5h3 M20 9.5v2 M19 10.5h2 M8.5 4v2 M7.5 5h2',
  message: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4.5 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  telecharger: 'M12 4v11 M7.5 10.5 12 15l4.5-4.5 M5 19.5h14',
  alerte: 'M10.7 4.6 3.3 17.5a1.5 1.5 0 0 0 1.3 2.2h14.8a1.5 1.5 0 0 0 1.3-2.2L13.3 4.6a1.5 1.5 0 0 0-2.6 0Z M12 9.5v4 M12 16.8h.01',
  dossier: 'M3.5 7a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1Z',
  audio: 'M9 17.5V6l10-2v11.5 M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z M19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  video: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z M10 8.8v6.4l5.2-3.2Z',
  partition: 'M3.5 7h17 M3.5 10.5h17 M3.5 14h17 M3.5 17.5h17 M15 17V6.5l3-1',
  coche: 'M5 12.5l4.5 4.5L19 7.5',
  recharger: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3 M19.5 4.5v4h-4',
  retablir: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3 M4.5 4.5v4h4',
  fleche: 'M19 12H5 M10.5 6.5 5 12l5.5 5.5',
  suite: 'M5 12h14 M13.5 6.5 19 12l-5.5 5.5',
  chant: 'M9 18V5.5l10-2V16 M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z M19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z M9 9.5l10-2',
  feuillet: 'M12 6.5C10 5 7 4.5 3.5 4.5v14c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-14c-3.5 0-6.5.5-8.5 2Z M12 6.5v14',
  connexion: 'M14 4.5h4.5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H14 M9.5 8l4 4-4 4 M13.5 12H4.5',
  telephone: 'M8 3.5h8a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z M11 17.5h2',
}
</script>

<template>
  <svg
    class="icone"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="DESSINS[props.nom] || ''" />
  </svg>
</template>

<style scoped>
.icone {
  width: 1.15em;
  height: 1.15em;
  flex: none;
  vertical-align: -0.2em;
}
</style>
