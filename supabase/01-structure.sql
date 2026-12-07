-- =====================================================================
-- Catalogue SDV — Script 1 : structure de la base et règles d'accès
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.
-- Tout est dans une transaction : en cas d'erreur, rien n'est créé.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Schéma « prive » : fonctions internes, non exposées par l'API
-- ---------------------------------------------------------------------
create schema if not exists prive;

-- ---------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------
create type public.role_membre as enum ('admin', 'contributeur');
create type public.statut_proposition as enum ('en_attente', 'publiee', 'refusee');

-- ---------------------------------------------------------------------
-- Table : groupes (réglages du groupe — une ligne pour SDV)
-- ---------------------------------------------------------------------
create table public.groupes (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique,
  nom                text not null,
  logo_url           text,
  contacts           text,
  priere_titre       text,
  priere_texte       text,
  message_fin        text,
  taille_police_min  numeric(4,1) not null default 8,
  cree_le            timestamptz not null default now(),
  modifie_le         timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Table : membres (comptes et rôles)
-- ---------------------------------------------------------------------
create table public.membres (
  id           uuid primary key references auth.users (id) on delete cascade,
  groupe_id    uuid not null references public.groupes (id) on delete cascade,
  nom_affiche  text,
  role         public.role_membre not null default 'contributeur',
  actif        boolean not null default true,
  cree_le      timestamptz not null default now(),
  modifie_le   timestamptz not null default now()
);
create index on public.membres (groupe_id);

-- ---------------------------------------------------------------------
-- Table : rubriques (moments de la messe / catégories liturgiques)
-- ---------------------------------------------------------------------
create table public.rubriques (
  id         uuid primary key default gen_random_uuid(),
  groupe_id  uuid not null references public.groupes (id) on delete cascade,
  libelle    text not null check (length(trim(libelle)) > 0),
  ordre      integer not null,
  actif      boolean not null default true,
  unique (groupe_id, libelle)
);
create index on public.rubriques (groupe_id, ordre);

-- ---------------------------------------------------------------------
-- Table : chants (fiches publiées)
-- paroles = liste ordonnée de blocs, par exemple :
--   [ {"type":"refrain", "label":"",  "texte":"..."},
--     {"type":"couplet", "label":"1", "texte":"..."} ]
-- ---------------------------------------------------------------------
create table public.chants (
  id               uuid primary key default gen_random_uuid(),
  groupe_id        uuid not null references public.groupes (id) on delete cascade,
  titre            text not null check (length(trim(titre)) > 0),
  incipit          text,
  paroles          jsonb not null default '[]'::jsonb check (jsonb_typeof(paroles) = 'array'),
  tonalite         text,
  tonalite_alt     text,
  rythme           text,
  style            text,
  connu_assemblee  boolean not null default false,
  auteur           text,
  lien_partition   text,
  lien_audio       text,
  lien_video       text,
  cree_le          timestamptz not null default now(),
  modifie_le       timestamptz not null default now(),
  cree_par         uuid references auth.users (id) on delete set null,
  modifie_par      uuid references auth.users (id) on delete set null
);
create index on public.chants (groupe_id, titre);

-- ---------------------------------------------------------------------
-- Table : chants_rubriques (un chant peut avoir plusieurs catégories)
-- ---------------------------------------------------------------------
create table public.chants_rubriques (
  chant_id     uuid not null references public.chants (id) on delete cascade,
  rubrique_id  uuid not null references public.rubriques (id) on delete cascade,
  primary key (chant_id, rubrique_id)
);
create index on public.chants_rubriques (rubrique_id);

-- ---------------------------------------------------------------------
-- Table : propositions (contributions en attente de validation)
-- chant_id vide = proposition d'un nouveau chant
-- contenu = la fiche proposée complète (y compris ses rubriques)
-- ---------------------------------------------------------------------
create table public.propositions (
  id                 uuid primary key default gen_random_uuid(),
  groupe_id          uuid not null references public.groupes (id) on delete cascade,
  chant_id           uuid references public.chants (id) on delete cascade,
  contenu            jsonb not null check (jsonb_typeof(contenu) = 'object'),
  statut             public.statut_proposition not null default 'en_attente',
  auteur_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  commentaire_admin  text,
  cree_le            timestamptz not null default now(),
  modifie_le         timestamptz not null default now(),
  traite_le          timestamptz,
  traite_par         uuid references auth.users (id) on delete set null
);
create index on public.propositions (groupe_id, statut);
create index on public.propositions (auteur_id);

-- ---------------------------------------------------------------------
-- Mise à jour automatique des dates (et de l'auteur de la modification)
-- ---------------------------------------------------------------------
create function prive.maj_dates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.modifie_le := now();
  return new;
end;
$$;

create function prive.maj_chant()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.cree_par := coalesce(new.cree_par, auth.uid());
  end if;
  new.modifie_le  := now();
  new.modifie_par := auth.uid();
  return new;
end;
$$;

create trigger maj_dates before update on public.groupes
  for each row execute function prive.maj_dates();
create trigger maj_dates before update on public.membres
  for each row execute function prive.maj_dates();
create trigger maj_dates before update on public.propositions
  for each row execute function prive.maj_dates();
create trigger maj_chant before insert or update on public.chants
  for each row execute function prive.maj_chant();

-- ---------------------------------------------------------------------
-- Fonctions utilisées par les règles d'accès
-- (« security definer » pour lire la table membres sans boucle de règles)
-- ---------------------------------------------------------------------
create function prive.mon_groupe()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select groupe_id from public.membres
  where id = auth.uid() and actif
$$;

create function prive.est_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membres
    where id = auth.uid() and actif and role = 'admin'
  )
$$;

create function prive.est_membre_actif()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membres
    where id = auth.uid() and actif
  )
$$;

grant usage on schema prive to anon, authenticated;
grant execute on all functions in schema prive to anon, authenticated;

-- ---------------------------------------------------------------------
-- Règles d'accès (RLS)
-- ---------------------------------------------------------------------
alter table public.groupes           enable row level security;
alter table public.membres           enable row level security;
alter table public.rubriques         enable row level security;
alter table public.chants            enable row level security;
alter table public.chants_rubriques  enable row level security;
alter table public.propositions      enable row level security;

-- Les visiteurs sans compte ne peuvent jamais écrire
revoke insert, update, delete, truncate on all tables in schema public from anon;

-- groupes : lecture publique, modification par l'administrateur du groupe
create policy "groupes_lecture_publique" on public.groupes
  for select to anon, authenticated using (true);
create policy "groupes_modif_admin" on public.groupes
  for update to authenticated
  using (prive.est_admin() and id = prive.mon_groupe())
  with check (prive.est_admin() and id = prive.mon_groupe());

-- membres : chacun voit sa propre fiche, l'administrateur gère son groupe
create policy "membres_lecture" on public.membres
  for select to authenticated
  using (id = auth.uid() or (prive.est_admin() and groupe_id = prive.mon_groupe()));
create policy "membres_ajout_admin" on public.membres
  for insert to authenticated
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());
create policy "membres_modif_admin" on public.membres
  for update to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe())
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());
create policy "membres_suppr_admin" on public.membres
  for delete to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe() and id <> auth.uid());

-- rubriques : lecture publique, gestion par l'administrateur
create policy "rubriques_lecture_publique" on public.rubriques
  for select to anon, authenticated using (true);
create policy "rubriques_ajout_admin" on public.rubriques
  for insert to authenticated
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());
create policy "rubriques_modif_admin" on public.rubriques
  for update to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe())
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());
create policy "rubriques_suppr_admin" on public.rubriques
  for delete to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe());

-- chants : lecture publique, écriture directe réservée à l'administrateur
-- (les contributeurs passent par la table propositions)
create policy "chants_lecture_publique" on public.chants
  for select to anon, authenticated using (true);
create policy "chants_ajout_admin" on public.chants
  for insert to authenticated
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());
create policy "chants_modif_admin" on public.chants
  for update to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe())
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());
create policy "chants_suppr_admin" on public.chants
  for delete to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe());

-- chants_rubriques : comme les chants
create policy "chants_rubriques_lecture_publique" on public.chants_rubriques
  for select to anon, authenticated using (true);
create policy "chants_rubriques_ajout_admin" on public.chants_rubriques
  for insert to authenticated
  with check (prive.est_admin() and exists (
    select 1 from public.chants c
    where c.id = chant_id and c.groupe_id = prive.mon_groupe()));
create policy "chants_rubriques_suppr_admin" on public.chants_rubriques
  for delete to authenticated
  using (prive.est_admin() and exists (
    select 1 from public.chants c
    where c.id = chant_id and c.groupe_id = prive.mon_groupe()));

-- propositions :
--   lecture : son auteur, ou l'administrateur du groupe
--   ajout   : tout membre actif, pour son groupe, en son nom, « en attente »
--   modif   : l'auteur tant que c'est en attente ; l'administrateur (publier/refuser)
--   suppr   : l'auteur tant que c'est en attente ; l'administrateur
create policy "propositions_lecture" on public.propositions
  for select to authenticated
  using (auteur_id = auth.uid() or (prive.est_admin() and groupe_id = prive.mon_groupe()));
create policy "propositions_ajout_membre" on public.propositions
  for insert to authenticated
  with check (
    prive.est_membre_actif()
    and groupe_id = prive.mon_groupe()
    and auteur_id = auth.uid()
    and statut = 'en_attente'
  );
create policy "propositions_modif_auteur" on public.propositions
  for update to authenticated
  using (auteur_id = auth.uid() and statut = 'en_attente' and prive.est_membre_actif())
  with check (auteur_id = auth.uid() and statut = 'en_attente' and groupe_id = prive.mon_groupe());
create policy "propositions_modif_admin" on public.propositions
  for update to authenticated
  using (prive.est_admin() and groupe_id = prive.mon_groupe())
  with check (prive.est_admin() and groupe_id = prive.mon_groupe());
create policy "propositions_suppr" on public.propositions
  for delete to authenticated
  using (
    (auteur_id = auth.uid() and statut = 'en_attente')
    or (prive.est_admin() and groupe_id = prive.mon_groupe())
  );

-- ---------------------------------------------------------------------
-- Données de départ : le groupe et la liste des rubriques
-- ---------------------------------------------------------------------
insert into public.groupes (slug, nom, logo_url, message_fin)
values ('sdv', 'SDV Souffle De Vie', 'logo.png', 'Bon dimanche à toutes et à tous !');

insert into public.rubriques (groupe_id, libelle, ordre)
select g.id, r.libelle, r.ordre
from public.groupes g,
  (values
    ('Entrée', 10), ('Kyrie', 20), ('Gloria', 30), ('Graduel / Psaume', 40),
    ('Acclamation', 50), ('Credo', 60), ('Prière universelle', 70), ('Quête', 80),
    ('Offertoire', 90), ('Sanctus', 100), ('Anamnèse', 110), ('Pater', 120),
    ('Agnus', 130), ('Communion', 140), ('Action de grâce', 150), ('Sortie', 160)
  ) as r (libelle, ordre)
where g.slug = 'sdv';

-- ---------------------------------------------------------------------
-- Le compte déjà créé (le seul existant) devient administrateur
-- ---------------------------------------------------------------------
insert into public.membres (id, groupe_id, nom_affiche, role)
select u.id, g.id, 'Administrateur', 'admin'
from auth.users u, public.groupes g
where g.slug = 'sdv';

commit;
