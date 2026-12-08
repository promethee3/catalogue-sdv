<script setup>
// Compare la version publiée d'un chant (avant) et la version proposée (apres).
// Sans « avant », il s'agit d'un nouveau chant : tout est affiché comme ajouté.
import { computed } from 'vue'
import { CHAMPS_TEXTE, comparerTextes, etiquetteBloc } from '../lib/edition.js'

const props = defineProps({
  avant: { type: Object, default: null },  // contenu (format formulaire) ou null
  apres: { type: Object, required: true },
  rubriques: { type: Array, required: true }, // [{ id, libelle }]
})

const nomRubrique = (id) => props.rubriques.find((r) => r.id === id)?.libelle ?? '(moment supprimé)'

const champs = computed(() => {
  const liste = []
  for (const { cle, libelle } of CHAMPS_TEXTE) {
    const a = (props.avant?.[cle] ?? '').trim()
    const b = (props.apres[cle] ?? '').trim()
    if (a === b) continue
    liste.push({ libelle, morceaux: comparerTextes(a, b) })
  }
  const ca = !!props.avant?.connu_assemblee
  const cb = !!props.apres.connu_assemblee
  if (props.avant ? ca !== cb : cb) {
    liste.push({
      libelle: 'Connu de l’assemblée',
      morceaux: [
        ...(props.avant ? [{ type: 'retrait', texte: ca ? 'Oui' : 'Non' }, { type: 'egal', texte: ' ' }] : []),
        { type: 'ajout', texte: cb ? 'Oui' : 'Non' },
      ],
    })
  }
  return liste
})

const moments = computed(() => {
  const a = new Set(props.avant?.rubriques ?? [])
  const b = new Set(props.apres.rubriques ?? [])
  const tous = [...new Set([...a, ...b])]
  return tous.map((id) => ({
    libelle: nomRubrique(id),
    etat: a.has(id) && b.has(id) ? 'egal' : b.has(id) ? 'ajout' : 'retrait',
  }))
})
const momentsChanges = computed(() => moments.value.some((m) => m.etat !== 'egal'))

// Paroles : comparaison bloc par bloc, dans l'ordre
const blocs = computed(() => {
  const a = props.avant?.paroles ?? []
  const b = props.apres.paroles ?? []
  const n = Math.max(a.length, b.length)
  const liste = []
  for (let i = 0; i < n; i++) {
    const x = a[i]
    const y = b[i]
    if (x && y) {
      const memeTexte = x.texte === y.texte
      const memeEtiquette = x.type === y.type && (x.label ?? '') === (y.label ?? '')
      liste.push({
        type: y.type,
        etat: memeTexte && memeEtiquette ? 'egal' : 'modifie',
        etiquetteAvant: memeEtiquette ? null : etiquetteBloc(x) || '—',
        etiquette: etiquetteBloc(y),
        morceaux: memeTexte ? [{ type: 'egal', texte: y.texte }] : comparerTextes(x.texte, y.texte),
      })
    } else if (y) {
      liste.push({ type: y.type, etat: 'ajout', etiquette: etiquetteBloc(y), morceaux: [{ type: 'ajout', texte: y.texte }] })
    } else {
      liste.push({ type: x.type, etat: 'retrait', etiquette: etiquetteBloc(x), morceaux: [{ type: 'retrait', texte: x.texte }] })
    }
  }
  return liste
})
const parolesChangees = computed(() => blocs.value.some((b) => b.etat !== 'egal'))
const rienAChanger = computed(() => props.avant && !champs.value.length && !momentsChanges.value && !parolesChangees.value)
</script>

<template>
  <div class="diff">
    <p v-if="rienAChanger" class="message-info">Aucune différence avec la version publiée.</p>

    <section v-if="champs.length" class="partie">
      <h4>{{ avant ? 'Informations modifiées' : 'Informations' }}</h4>
      <dl>
        <div v-for="c in champs" :key="c.libelle" class="ligne">
          <dt>{{ c.libelle }}</dt>
          <dd><span v-for="(m, i) in c.morceaux" :key="i" :class="m.type">{{ m.texte }}</span></dd>
        </div>
      </dl>
    </section>

    <section v-if="momentsChanges" class="partie">
      <h4>Moments de la messe</h4>
      <div class="moments">
        <span v-for="m in moments" :key="m.libelle" :class="['moment', m.etat]">{{ m.libelle }}</span>
      </div>
    </section>

    <section v-if="parolesChangees || !avant" class="partie">
      <h4>Paroles</h4>
      <p v-if="!blocs.length" class="vide">Pas de paroles.</p>
      <div v-for="(b, i) in blocs" :key="i" :class="['bloc', b.type, 'etat-' + b.etat]">
        <span class="etiquette">
          <span v-if="b.etiquetteAvant" class="retrait">{{ b.etiquetteAvant }}</span>
          {{ b.etiquette }}
        </span>
        <span class="texte"><span v-for="(m, j) in b.morceaux" :key="j" :class="m.type">{{ m.texte }}</span></span>
      </div>
    </section>

    <p v-if="avant && (champs.length || momentsChanges || parolesChangees)" class="legende">
      <span class="ajout">Texte ajouté</span> · <span class="retrait">texte retiré</span>
    </p>
  </div>
</template>

<style scoped>
.partie { margin-bottom: 18px; }
h4 {
  font-family: var(--police-texte);
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--or-fonce);
  margin: 0 0 8px;
}
dl { margin: 0; }
.ligne { display: grid; grid-template-columns: 170px 1fr; gap: 10px; padding: 6px 0; border-bottom: 1px dashed #ece6d6; }
dt { color: var(--texte-doux); font-size: 15px; }
dd { margin: 0; word-break: break-word; }

.ajout { background: #d8f0e0; color: #1d5e37; border-radius: 3px; }
.retrait { background: #fbdcd9; color: #8c1d16; text-decoration: line-through; border-radius: 3px; }

.moments { display: flex; flex-wrap: wrap; gap: 6px; }
.moment { border-radius: 999px; padding: 2px 12px; font-size: 14px; background: var(--bleu-clair); color: var(--bleu-nuit); }
.moment.ajout { text-decoration: none; }

.bloc {
  display: grid;
  grid-template-columns: 3.4em 1fr;
  padding: 6px 8px;
  margin-bottom: 6px;
  border-radius: 8px;
  line-height: 1.6;
}
.bloc.refrain .texte { font-weight: 700; }
.bloc.etat-egal { opacity: 0.55; }
.bloc.etat-modifie { background: #fffaf0; border-left: 3px solid var(--or); }
.bloc.etat-ajout { border-left: 3px solid var(--succes); }
.bloc.etat-retrait { border-left: 3px solid var(--erreur); }
.etiquette { color: var(--or-fonce); font-weight: 700; }
.texte { white-space: pre-line; }
.vide { color: var(--texte-doux); font-style: italic; }
.legende { font-size: 14px; color: var(--texte-doux); }
.legende span { padding: 0 4px; }

@media (max-width: 600px) {
  .ligne { grid-template-columns: 1fr; gap: 2px; }
}
</style>
