-- =====================================================================
-- Catalogue SDV — Script 7 : célébrations et modèles de célébration
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.
-- Tout est dans une transaction : en cas d'erreur, rien n'est modifié.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Modèles de célébration (gérés par l'administrateur)
-- moments = [ { rubrique_id, mode: chants|mention|psaume|absent, mention } ]
-- Un moment absent de la liste est considéré comme « absent ».
-- ---------------------------------------------------------------------
create table public.modeles_celebration (
  id          uuid primary key default gen_random_uuid(),
  groupe_id   uuid not null references public.groupes (id) on delete cascade,
  nom         text not null check (length(trim(nom)) > 0),
  type        text not null default 'dominicale',
  moments     jsonb not null default '[]'::jsonb check (jsonb_typeof(moments) = 'array'),
  ordre       integer not null default 0,
  cree_le     timestamptz not null default now(),
  modifie_le  timestamptz not null default now(),
  unique (groupe_id, nom)
);

-- ---------------------------------------------------------------------
-- Célébrations préparées (historique compris)
-- lectures = [ { type, libelle, ref, choix: [ref, ...] } ]
-- moments  = [ { rubrique_id, libelle, mode, mention,
--                chants: [ { chant_id } ], psaume: { ref, refrain } } ]
-- ---------------------------------------------------------------------
create table public.celebrations (
  id               uuid primary key default gen_random_uuid(),
  groupe_id        uuid not null references public.groupes (id) on delete cascade,
  date             date not null,
  type             text not null default 'dominicale'
                   check (type in ('dominicale', 'anticipee', 'semaine', 'solennite',
                                   'mariage', 'funerailles', 'animation', 'autre')),
  statut           text not null default 'en_preparation'
                   check (statut in ('en_preparation', 'prete')),
  titre            text,
  annee            text,
  couleur          text,
  temps_liturgique text,
  degre            text,
  messe_aelf       text,
  accueil          text,
  lectures         jsonb not null default '[]'::jsonb check (jsonb_typeof(lectures) = 'array'),
  moments          jsonb not null default '[]'::jsonb check (jsonb_typeof(moments) = 'array'),
  modele_id        uuid references public.modeles_celebration (id) on delete set null,
  cree_le          timestamptz not null default now(),
  modifie_le       timestamptz not null default now(),
  cree_par         uuid references auth.users (id) on delete set null,
  modifie_par      uuid references auth.users (id) on delete set null,
  cree_par_nom     text,
  modifie_par_nom  text
);
create index on public.celebrations (groupe_id, date desc);

-- Qui a créé / modifié en dernier (avec le nom, lisible par tous les membres)
create function prive.maj_celebration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nom text := (select coalesce(nom_affiche, email) from public.membres where id = auth.uid());
begin
  if tg_op = 'INSERT' then
    new.cree_par := auth.uid();
    new.cree_par_nom := v_nom;
    new.cree_le := now();
  else
    new.cree_par := old.cree_par;
    new.cree_par_nom := old.cree_par_nom;
    new.cree_le := old.cree_le;
  end if;
  new.modifie_par := auth.uid();
  new.modifie_par_nom := v_nom;
  new.modifie_le := now();
  return new;
end;
$$;

create trigger maj_celebration before insert or update on public.celebrations
  for each row execute function prive.maj_celebration();
create trigger maj_dates before update on public.modeles_celebration
  for each row execute function prive.maj_dates();

-- ---------------------------------------------------------------------
-- Règles d'accès
-- ---------------------------------------------------------------------
alter table public.modeles_celebration enable row level security;
alter table public.celebrations        enable row level security;
revoke insert, update, delete, truncate on public.modeles_celebration, public.celebrations from anon;
revoke select on public.modeles_celebration, public.celebrations from anon;

-- Modèles : lus par les membres actifs, gérés par l'administrateur
create policy "modeles_lecture_membres" on public.modeles_celebration
  for select to authenticated
  using (prive.est_membre_actif() and groupe_id = prive.mon_groupe());
create policy "modeles_ajout_admin" on public.modeles_celebration
  for insert to authenticated
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());
create policy "modeles_modif_admin" on public.modeles_celebration
  for update to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe())
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());
create policy "modeles_suppr_admin" on public.modeles_celebration
  for delete to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe());

-- Célébrations : lues, créées et modifiées par les membres actifs du groupe ;
-- supprimées par leur auteur ou par l'administrateur
create policy "celebrations_lecture_membres" on public.celebrations
  for select to authenticated
  using (prive.est_membre_actif() and groupe_id = prive.mon_groupe());
create policy "celebrations_ajout_membres" on public.celebrations
  for insert to authenticated
  with check (prive.est_membre_actif() and groupe_id = prive.mon_groupe());
create policy "celebrations_modif_membres" on public.celebrations
  for update to authenticated
  using (prive.est_membre_actif() and groupe_id = prive.mon_groupe())
  with check (prive.est_membre_actif() and groupe_id = prive.mon_groupe());
create policy "celebrations_suppr" on public.celebrations
  for delete to authenticated
  using (
    groupe_id = prive.mon_groupe()
    and (prive.est_admin() or (cree_par = auth.uid() and prive.est_membre_actif()))
  );

-- ---------------------------------------------------------------------
-- Quatre modèles de départ (modifiables ensuite dans le site)
-- ---------------------------------------------------------------------
with g as (select id from public.groupes where slug = 'sdv'),
r as (select id, libelle from public.rubriques where groupe_id = (select id from g)),
-- Réglage de chaque moment, par modèle : (modèle, moment, mode, mention)
reglages (modele, libelle, mode, mention) as (values
  ('Dimanche ordinaire', 'Entrée', 'chants', ''),
  ('Dimanche ordinaire', 'Kyrie', 'chants', ''),
  ('Dimanche ordinaire', 'Gloria', 'chants', ''),
  ('Dimanche ordinaire', 'Graduel / Psaume', 'psaume', ''),
  ('Dimanche ordinaire', 'Acclamation', 'chants', ''),
  ('Dimanche ordinaire', 'Credo', 'mention', 'Proclamé'),
  ('Dimanche ordinaire', 'Prière universelle', 'chants', ''),
  ('Dimanche ordinaire', 'Quête', 'chants', ''),
  ('Dimanche ordinaire', 'Offertoire', 'chants', ''),
  ('Dimanche ordinaire', 'Sanctus', 'chants', ''),
  ('Dimanche ordinaire', 'Anamnèse', 'mention', 'Prêtre'),
  ('Dimanche ordinaire', 'Pater', 'mention', 'Récité'),
  ('Dimanche ordinaire', 'Agnus', 'chants', ''),
  ('Dimanche ordinaire', 'Communion', 'chants', ''),
  ('Dimanche ordinaire', 'Action de grâce', 'chants', ''),
  ('Dimanche ordinaire', 'Sortie', 'chants', ''),

  ('Grande fête', 'Entrée', 'chants', ''),
  ('Grande fête', 'Kyrie', 'chants', ''),
  ('Grande fête', 'Gloria', 'chants', ''),
  ('Grande fête', 'Graduel / Psaume', 'psaume', ''),
  ('Grande fête', 'Acclamation', 'chants', ''),
  ('Grande fête', 'Credo', 'mention', 'Proclamé'),
  ('Grande fête', 'Prière universelle', 'chants', ''),
  ('Grande fête', 'Quête', 'chants', ''),
  ('Grande fête', 'Offertoire', 'chants', ''),
  ('Grande fête', 'Sanctus', 'chants', ''),
  ('Grande fête', 'Anamnèse', 'chants', ''),
  ('Grande fête', 'Pater', 'mention', 'Récité'),
  ('Grande fête', 'Agnus', 'chants', ''),
  ('Grande fête', 'Communion', 'chants', ''),
  ('Grande fête', 'Action de grâce', 'chants', ''),
  ('Grande fête', 'Sortie', 'chants', ''),

  ('Mariage', 'Entrée', 'chants', ''),
  ('Mariage', 'Kyrie', 'chants', ''),
  ('Mariage', 'Gloria', 'chants', ''),
  ('Mariage', 'Graduel / Psaume', 'chants', ''),
  ('Mariage', 'Acclamation', 'chants', ''),
  ('Mariage', 'Signature', 'chants', ''),
  ('Mariage', 'Prière universelle', 'chants', ''),
  ('Mariage', 'Quête', 'chants', ''),
  ('Mariage', 'Offertoire', 'chants', ''),
  ('Mariage', 'Sanctus', 'chants', ''),
  ('Mariage', 'Agnus', 'chants', ''),
  ('Mariage', 'Communion', 'chants', ''),
  ('Mariage', 'Action de grâce', 'chants', ''),
  ('Mariage', 'Sortie', 'chants', ''),

  ('Funérailles', 'Entrée', 'chants', ''),
  ('Funérailles', 'Kyrie', 'chants', ''),
  ('Funérailles', 'Graduel / Psaume', 'psaume', ''),
  ('Funérailles', 'Acclamation', 'chants', ''),
  ('Funérailles', 'Prière universelle', 'chants', ''),
  ('Funérailles', 'Quête', 'chants', ''),
  ('Funérailles', 'Offertoire', 'chants', ''),
  ('Funérailles', 'Sanctus', 'chants', ''),
  ('Funérailles', 'Anamnèse', 'mention', 'Prêtre'),
  ('Funérailles', 'Pater', 'mention', 'Récité'),
  ('Funérailles', 'Agnus', 'chants', ''),
  ('Funérailles', 'Communion', 'chants', ''),
  ('Funérailles', 'Action de grâce', 'chants', ''),
  ('Funérailles', 'Sortie', 'chants', '')
),
modeles (nom, type, ordre) as (values
  ('Dimanche ordinaire', 'dominicale', 10),
  ('Grande fête', 'solennite', 20),
  ('Mariage', 'mariage', 30),
  ('Funérailles', 'funerailles', 40)
)
insert into public.modeles_celebration (groupe_id, nom, type, ordre, moments)
select
  (select id from g),
  m.nom,
  m.type,
  m.ordre,
  coalesce((
    select jsonb_agg(jsonb_build_object('rubrique_id', r.id, 'mode', x.mode, 'mention', x.mention))
    from reglages x join r on r.libelle = x.libelle
    where x.modele = m.nom
  ), '[]'::jsonb)
from modeles m
on conflict (groupe_id, nom) do nothing;

commit;
