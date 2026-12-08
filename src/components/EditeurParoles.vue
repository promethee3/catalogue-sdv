<script setup>
import { ref } from 'vue'
import { decouperParoles } from '../lib/edition.js'

// Liste des blocs (refrains / couplets), modifiée directement
const blocs = defineModel({ type: Array, required: true })

const collage = ref(false)
const texteColle = ref('')

function prochainNumero() {
  const numeros = blocs.value.filter((b) => b.type === 'couplet').map((b) => parseInt(b.label, 10)).filter((n) => !isNaN(n))
  return numeros.length ? String(Math.max(...numeros) + 1) : '1'
}

function ajouter(type) {
  blocs.value.push({ type, label: type === 'couplet' ? prochainNumero() : '', texte: '' })
}

function deplacer(i, sens) {
  const j = i + sens
  if (j < 0 || j >= blocs.value.length) return
  const copie = [...blocs.value]
  ;[copie[i], copie[j]] = [copie[j], copie[i]]
  blocs.value = copie
}

function retirer(i) {
  if (blocs.value[i].texte.trim() && !confirm('Supprimer ce bloc de paroles ?')) return
  blocs.value.splice(i, 1)
}

function decouper() {
  const nouveaux = decouperParoles(texteColle.value)
  if (!nouveaux.length) return
  if (blocs.value.some((b) => b.texte.trim()) && !confirm('Remplacer les paroles déjà saisies par le texte collé ?')) return
  blocs.value = nouveaux
  texteColle.value = ''
  collage.value = false
}

// Zone de texte qui s'agrandit avec son contenu
function ajuster(e) {
  const zone = e.target
  zone.style.height = 'auto'
  zone.style.height = `${zone.scrollHeight + 2}px`
}
const vAuto = {
  mounted: (el) => ajuster({ target: el }),
  updated: (el) => ajuster({ target: el }),
}
</script>

<template>
  <div class="editeur">
    <div class="outils-haut">
      <button type="button" class="bouton bouton-clair" @click="collage = !collage">
        <Icone nom="coller" /> {{ collage ? 'Fermer' : 'Coller des paroles' }}
      </button>
    </div>

    <div v-if="collage" class="collage">
      <p class="aide">
        Collez le texte complet du chant. Les lignes commençant par <strong>R/</strong>, <strong>Ref :</strong>
        ou <strong>Refrain :</strong> deviennent des refrains, celles commençant par <strong>1)</strong>,
        <strong>2.</strong>… des couplets. Une ligne vide sépare deux blocs.
      </p>
      <textarea v-model="texteColle" v-auto rows="6" placeholder="R/ Seigneur mon Dieu…&#10;1) Je viens à toi…" @input="ajuster" />
      <button type="button" class="bouton bouton-or" :disabled="!texteColle.trim()" @click="decouper">
        Découper automatiquement
      </button>
    </div>

    <p v-if="!blocs.length" class="vide">Aucune parole pour l’instant. Ajoutez un refrain ou un couplet, ou collez un texte.</p>

    <ol class="blocs">
      <li v-for="(bloc, i) in blocs" :key="i" :class="['bloc', bloc.type]">
        <div class="entete-bloc">
          <div class="type" role="radiogroup" aria-label="Type de bloc">
            <button type="button" :class="{ actif: bloc.type === 'refrain' }" @click="bloc.type = 'refrain'">Refrain</button>
            <button type="button" :class="{ actif: bloc.type === 'couplet' }" @click="bloc.type = 'couplet'">Couplet</button>
          </div>
          <label class="numero">
            <span>{{ bloc.type === 'refrain' ? 'N° (facultatif)' : 'N°' }}</span>
            <input v-model="bloc.label" type="text" maxlength="8" />
          </label>
          <div class="actions">
            <button type="button" title="Monter" aria-label="Monter" :disabled="i === 0" @click="deplacer(i, -1)">↑</button>
            <button type="button" title="Descendre" aria-label="Descendre" :disabled="i === blocs.length - 1" @click="deplacer(i, 1)">↓</button>
            <button type="button" title="Supprimer" aria-label="Supprimer" class="suppr" @click="retirer(i)">✕</button>
          </div>
        </div>
        <textarea
          v-model="bloc.texte"
          v-auto
          rows="2"
          :placeholder="bloc.type === 'refrain' ? 'Texte du refrain' : 'Texte du couplet'"
          @input="ajuster"
        />
      </li>
    </ol>

    <div class="ajouts">
      <button type="button" class="bouton bouton-clair" @click="ajouter('refrain')">+ Refrain</button>
      <button type="button" class="bouton bouton-clair" @click="ajouter('couplet')">+ Couplet</button>
    </div>
  </div>
</template>

<style scoped>
.outils-haut { display: flex; justify-content: flex-end; margin-bottom: 10px; }
.collage {
  background: var(--bleu-clair);
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.collage .aide { margin: 0; font-size: 14px; color: var(--texte-doux); }
.collage .bouton { align-self: flex-start; }

textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1.5px solid #d6d9e2;
  border-radius: 10px;
  font: 16px/1.5 var(--police-texte);
  resize: vertical;
  overflow: hidden;
  background: var(--blanc);
}
textarea:focus { outline: none; border-color: var(--or); box-shadow: 0 0 0 3px rgba(201, 162, 74, 0.25); }

.vide { color: var(--texte-doux); font-style: italic; }
.blocs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.bloc {
  border: 1px solid #e6e1d4;
  border-left: 4px solid #c7cddc;
  border-radius: 12px;
  padding: 10px 12px 12px;
  background: #fdfcf9;
}
.bloc.refrain { border-left-color: var(--or); background: rgba(233, 212, 156, 0.12); }
.bloc.refrain textarea { font-weight: 600; }

.entete-bloc { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
.type { display: inline-flex; border: 1px solid #d6d9e2; border-radius: 999px; overflow: hidden; }
.type button {
  border: none;
  background: var(--blanc);
  padding: 5px 12px;
  font: 600 13px var(--police-texte);
  color: var(--texte-doux);
  cursor: pointer;
}
.type button.actif { background: var(--bleu-nuit); color: var(--or-clair); }
.numero { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--texte-doux); }
.numero input {
  width: 64px;
  padding: 4px 8px;
  border: 1px solid #d6d9e2;
  border-radius: 8px;
  font: 15px var(--police-texte);
}
.actions { margin-left: auto; display: flex; gap: 4px; }
.actions button {
  width: 34px;
  height: 34px;
  border: 1px solid #d6d9e2;
  border-radius: 8px;
  background: var(--blanc);
  cursor: pointer;
  font-size: 15px;
  color: var(--bleu-nuit);
}
.actions button:disabled { opacity: 0.35; cursor: default; }
.actions .suppr { color: var(--erreur); }

.ajouts { display: flex; gap: 10px; margin-top: 12px; flex-wrap: wrap; }
</style>
