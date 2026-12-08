-- =============================================================
-- Catalogue SDV — Étape 6 : bibliothèque d'images de fête
-- À exécuter une fois dans Supabase (SQL Editor → Run).
--
-- Une ligne par image ajoutée par l'administrateur. Le fichier lui-même
-- est rangé dans le stockage « images » (dossier « fetes/ »), déjà créé
-- à l'étape 3 : lecture publique, ajout et suppression par l'administrateur.
-- =============================================================

begin;

create table if not exists public.images_fete (
  id         uuid primary key default gen_random_uuid(),
  groupe_id  uuid not null references public.groupes (id) on delete cascade,
  nom        text not null check (length(trim(nom)) > 0),
  chemin     text not null,                       -- emplacement du fichier dans le stockage
  fetes      text[] not null default '{}',        -- Noël, Pâques, Mariage…
  largeur    integer,
  hauteur    integer,
  cree_le    timestamptz not null default now()
);

create index if not exists images_fete_groupe on public.images_fete (groupe_id);

-- ---------------------------------------------------------------------
-- Règles d'accès
-- ---------------------------------------------------------------------
alter table public.images_fete enable row level security;
revoke insert, update, delete, truncate on public.images_fete from anon;
revoke select on public.images_fete from anon;

-- Lues par les membres actifs (pour décorer les feuillets), gérées par l'administrateur
drop policy if exists "images_fete_lecture_membres" on public.images_fete;
create policy "images_fete_lecture_membres" on public.images_fete
  for select to authenticated
  using (prive.est_membre_actif() and groupe_id = prive.mon_groupe());

drop policy if exists "images_fete_ajout_admin" on public.images_fete;
create policy "images_fete_ajout_admin" on public.images_fete
  for insert to authenticated
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());

drop policy if exists "images_fete_modif_admin" on public.images_fete;
create policy "images_fete_modif_admin" on public.images_fete
  for update to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe())
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());

drop policy if exists "images_fete_suppr_admin" on public.images_fete;
create policy "images_fete_suppr_admin" on public.images_fete
  for delete to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe());

commit;
