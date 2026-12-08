<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { supabase } from '../lib/supabase.js'
import { session, marquerReponsesVues } from '../lib/session.js'

const route = useRoute()
const etat = ref('chargement')
const propositions = ref([])
const envoye = ref(route.query.envoye === '1')

const STATUTS = {
  en_attente: { libelle: 'En attente', classe: 'attente' },
  publiee: { libelle: 'Publiée', classe: 'publiee' },
  refusee: { libelle: 'Refusée', classe: 'refusee' },
}

async function charger() {
  const { data, error } = await supabase
    .from('propositions')
    .select('id, chant_id, contenu, statut, commentaire_admin, cree_le, traite_le, vue_par_auteur')
    .eq('auteur_id', session.utilisateur.id)
    .order('cree_le', { ascending: false })
  if (error) {
    etat.value = 'erreur'
    return
  }
  // Les réponses non vues restent mises en évidence pendant cette visite,
  // puis sont marquées comme vues (le chiffre du menu disparaît).
  propositions.value = data
  etat.value = 'pret'
  if (data.some((p) => !p.vue_par_auteur)) await marquerReponsesVues()
}

onMounted(charger)

async function retirer(p) {
  if (!confirm(`Retirer votre proposition « ${p.contenu.titre} » ?`)) return
  const { error } = await supabase.from('propositions').delete().eq('id', p.id)
  if (!error) await charger()
}

const date = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
</script>

<template>
  <section class="conteneur page etroit">
    <h1 class="page-titre">Mes propositions</h1>
    <p class="page-sous-titre">Les chants que vous avez ajoutés ou modifiés, et leur suivi.</p>

    <div v-if="envoye" class="message-succes">
      Merci ! Votre proposition a été envoyée. Elle sera visible sur le site après validation.
    </div>

    <p v-if="etat === 'chargement'" class="message-info">Chargement…</p>
    <p v-else-if="etat === 'erreur'" class="message-erreur">Impossible de charger vos propositions.</p>
    <div v-else-if="!propositions.length" class="carte vide">
      <p>Vous n’avez encore rien proposé.</p>
      <RouterLink to="/chants/nouveau" class="bouton bouton-or">+ Ajouter un chant</RouterLink>
    </div>

    <ul v-else class="liste">
      <li v-for="p in propositions" :key="p.id" :class="['carte', 'ligne', { nouvelle: !p.vue_par_auteur }]">
        <div class="haut">
          <span v-if="!p.vue_par_auteur" class="nouveau">Nouveau</span>
          <span :class="['statut', STATUTS[p.statut].classe]">{{ STATUTS[p.statut].libelle }}</span>
          <span class="type">{{ p.chant_id && p.statut !== 'publiee' ? 'Modification' : p.chant_id ? '' : 'Nouveau chant' }}</span>
        </div>
        <h2>{{ p.contenu.titre }}</h2>
        <p class="meta">
          Envoyée le {{ date(p.cree_le) }}
          <template v-if="p.traite_le"> · traitée le {{ date(p.traite_le) }}</template>
        </p>
        <p v-if="p.commentaire_admin" class="commentaire">
          <strong>Commentaire de l’administrateur :</strong> {{ p.commentaire_admin }}
        </p>
        <div class="actions">
          <template v-if="p.statut === 'en_attente'">
            <RouterLink :to="`/propositions/${p.id}/modifier`" class="bouton bouton-clair bouton-petit">Modifier</RouterLink>
            <button class="bouton bouton-danger bouton-petit" @click="retirer(p)">Retirer</button>
          </template>
          <RouterLink v-else-if="p.statut === 'publiee' && p.chant_id" :to="`/chants/${p.chant_id}`" class="bouton bouton-clair bouton-petit">
            Voir le chant
          </RouterLink>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.etroit { max-width: 760px; }
.liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
.ligne { padding: 18px 20px; }
.haut { display: flex; gap: 10px; align-items: center; }
.ligne.nouvelle { box-shadow: 0 0 0 2px var(--or), var(--ombre); }
.nouveau {
  font-size: 12px;
  font-weight: 700;
  border-radius: 999px;
  padding: 3px 10px;
  background: #d9534f;
  color: var(--blanc);
}
.statut { font-size: 12px; font-weight: 700; border-radius: 999px; padding: 3px 10px; }
.statut.attente { background: rgba(233, 212, 156, 0.5); color: var(--or-fonce); }
.statut.publiee { background: #d8f0e0; color: #1d5e37; }
.statut.refusee { background: #fbdcd9; color: #8c1d16; }
.type { font-size: 13px; color: var(--texte-doux); }
h2 { font-size: 20px; margin: 8px 0 2px; }
.meta { margin: 0; color: var(--texte-doux); font-size: 14px; }
.commentaire { background: var(--creme); border-radius: 8px; padding: 8px 12px; margin: 10px 0 0; font-size: 15px; }
.actions { display: flex; gap: 8px; margin-top: 12px; }
.actions:empty { display: none; }
.vide { text-align: center; color: var(--texte-doux); }
</style>
