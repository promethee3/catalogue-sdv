import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const cle = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !cle) {
  throw new Error('Adresse ou clé Supabase manquante : vérifiez le fichier .env')
}

// Seule la clé PUBLIQUE est utilisée ici. La sécurité repose sur les règles RLS.
export const supabase = createClient(url, cle)
