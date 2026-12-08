// =====================================================================
// Catalogue SDV — Fonction serveur « gerer-membres »
// Tourne chez Supabase : c'est elle seule qui utilise la clé secrète
// (fournie automatiquement par Supabase, jamais écrite ici).
//
// Actions (réservées à un administrateur actif) :
//   { action: "creer", email, nom, role }   → crée le compte, renvoie un mot de passe provisoire
//   { action: "reinitialiser", id }         → nouveau mot de passe provisoire
//   { action: "supprimer", id }             → supprime le compte
// =====================================================================

import { createClient } from 'npm:@supabase/supabase-js@2'

const ENTETES = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function reponse(corps: unknown, statut = 200) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { ...ENTETES, 'Content-Type': 'application/json' },
  })
}

// Mot de passe provisoire lisible (sans 0/O, 1/l/I) : ex. « Kx7m-Pq3t-Wz9a »
function motDePasseProvisoire() {
  const lettres = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const octets = crypto.getRandomValues(new Uint8Array(12))
  const car = Array.from(octets, (o) => lettres[o % lettres.length]).join('')
  return `${car.slice(0, 4)}-${car.slice(4, 8)}-${car.slice(8, 12)}`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: ENTETES })
  if (req.method !== 'POST') return reponse({ erreur: 'Méthode non autorisée' }, 405)

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )

  // 1. Qui appelle ? (vérification du jeton de connexion)
  const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: qui, error: errQui } = await admin.auth.getUser(jeton)
  if (errQui || !qui?.user) return reponse({ erreur: 'Connexion requise' }, 401)

  // 2. Est-ce un administrateur actif ?
  const { data: moi } = await admin
    .from('membres')
    .select('id, groupe_id, role, actif')
    .eq('id', qui.user.id)
    .maybeSingle()
  if (!moi || !moi.actif || moi.role !== 'admin') {
    return reponse({ erreur: 'Réservé à l’administrateur' }, 403)
  }

  let corps: Record<string, string>
  try {
    corps = await req.json()
  } catch {
    return reponse({ erreur: 'Requête invalide' }, 400)
  }

  // Vérifie que le compte visé appartient au même groupe
  async function membreDuGroupe(id: string) {
    const { data } = await admin.from('membres').select('id, groupe_id').eq('id', id).maybeSingle()
    return data && data.groupe_id === moi!.groupe_id
  }

  switch (corps.action) {
    case 'creer': {
      const email = (corps.email ?? '').trim().toLowerCase()
      const nom = (corps.nom ?? '').trim()
      const role = corps.role === 'admin' ? 'admin' : 'contributeur'
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reponse({ erreur: 'Adresse e-mail invalide' }, 400)
      if (!nom) return reponse({ erreur: 'Le nom est obligatoire' }, 400)

      const motDePasse = motDePasseProvisoire()
      const { data: cree, error } = await admin.auth.admin.createUser({
        email,
        password: motDePasse,
        email_confirm: true,
      })
      if (error || !cree?.user) {
        const existe = /already|registered|exists/i.test(error?.message ?? '')
        return reponse({ erreur: existe ? 'Un compte existe déjà avec cette adresse' : 'Création impossible' }, 400)
      }

      const { error: errMembre } = await admin.from('membres').insert({
        id: cree.user.id,
        groupe_id: moi.groupe_id,
        nom_affiche: nom,
        email,
        role,
        doit_changer_mdp: true,
      })
      if (errMembre) {
        await admin.auth.admin.deleteUser(cree.user.id)
        return reponse({ erreur: 'Création impossible' }, 500)
      }
      return reponse({ id: cree.user.id, motDePasse })
    }

    case 'reinitialiser': {
      if (!corps.id || !(await membreDuGroupe(corps.id))) return reponse({ erreur: 'Compte introuvable' }, 404)
      const motDePasse = motDePasseProvisoire()
      const { error } = await admin.auth.admin.updateUserById(corps.id, { password: motDePasse })
      if (error) return reponse({ erreur: 'Réinitialisation impossible' }, 500)
      await admin.from('membres').update({ doit_changer_mdp: true }).eq('id', corps.id)
      return reponse({ motDePasse })
    }

    case 'supprimer': {
      if (corps.id === moi.id) return reponse({ erreur: 'Vous ne pouvez pas supprimer votre propre compte' }, 400)
      if (!corps.id || !(await membreDuGroupe(corps.id))) return reponse({ erreur: 'Compte introuvable' }, 404)
      const { error } = await admin.auth.admin.deleteUser(corps.id)
      if (error) return reponse({ erreur: 'Suppression impossible' }, 500)
      return reponse({ ok: true })
    }

    default:
      return reponse({ erreur: 'Action inconnue' }, 400)
  }
})
