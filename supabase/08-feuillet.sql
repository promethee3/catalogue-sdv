-- =============================================================
-- Catalogue SDV — Étape 5 : réglages du feuillet
-- À exécuter une fois dans Supabase (SQL Editor → Run).
--
-- Ajoute aux célébrations une case « feuillet » qui garde :
-- le format du papier, la version (fidèles, groupe, instrumentistes),
-- la taille du texte, les textes libres et la page 4 propre à la célébration.
-- Les règles d'accès (RLS) des célébrations s'appliquent telles quelles.
-- =============================================================

alter table public.celebrations
  add column if not exists feuillet jsonb not null default '{}'::jsonb;

alter table public.celebrations
  drop constraint if exists celebrations_feuillet_objet;
alter table public.celebrations
  add constraint celebrations_feuillet_objet check (jsonb_typeof(feuillet) = 'object');
