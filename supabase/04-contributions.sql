-- =====================================================================
-- Catalogue SDV — Script 4 : contributions, validation, comptes, images
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor (après les scripts 1 à 3).
-- Tout est dans une transaction : en cas d'erreur, rien n'est modifié.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- membres : adresse e-mail (pour la liste des comptes)
-- et obligation de changer le mot de passe provisoire
-- ---------------------------------------------------------------------
alter table public.membres
  add column email text,
  add column doit_changer_mdp boolean not null default false;

update public.membres m
set email = u.email
from auth.users u
where u.id = m.id and m.email is null;

-- ---------------------------------------------------------------------
-- Enregistrer un chant et ses moments en une seule opération
-- (réservé à l'administrateur ; les règles RLS s'appliquent aussi)
-- p_contenu = { titre, incipit, paroles, tonalite, tonalite_alt, rythme,
--               style, connu_assemblee, auteur, lien_partition, lien_audio,
--               lien_video, rubriques: [id, ...] }
-- ---------------------------------------------------------------------
create function public.enregistrer_chant(p_chant_id uuid, p_contenu jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_groupe uuid := prive.mon_groupe();
  v_id uuid;
  v_rubriques uuid[];
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administrateur';
  end if;

  select coalesce(array_agg(x::uuid), '{}')
  into v_rubriques
  from jsonb_array_elements_text(coalesce(p_contenu->'rubriques', '[]'::jsonb)) as x;

  if cardinality(v_rubriques) = 0 then
    raise exception 'Choisissez au moins un moment de la messe';
  end if;

  if p_chant_id is null then
    insert into public.chants (
      groupe_id, titre, incipit, paroles, tonalite, tonalite_alt, rythme, style,
      connu_assemblee, auteur, lien_partition, lien_audio, lien_video
    ) values (
      v_groupe,
      trim(p_contenu->>'titre'),
      nullif(trim(p_contenu->>'incipit'), ''),
      coalesce(p_contenu->'paroles', '[]'::jsonb),
      nullif(trim(p_contenu->>'tonalite'), ''),
      nullif(trim(p_contenu->>'tonalite_alt'), ''),
      nullif(trim(p_contenu->>'rythme'), ''),
      nullif(trim(p_contenu->>'style'), ''),
      coalesce((p_contenu->>'connu_assemblee')::boolean, false),
      nullif(trim(p_contenu->>'auteur'), ''),
      nullif(trim(p_contenu->>'lien_partition'), ''),
      nullif(trim(p_contenu->>'lien_audio'), ''),
      nullif(trim(p_contenu->>'lien_video'), '')
    )
    returning id into v_id;
  else
    update public.chants set
      titre           = trim(p_contenu->>'titre'),
      incipit         = nullif(trim(p_contenu->>'incipit'), ''),
      paroles         = coalesce(p_contenu->'paroles', '[]'::jsonb),
      tonalite        = nullif(trim(p_contenu->>'tonalite'), ''),
      tonalite_alt    = nullif(trim(p_contenu->>'tonalite_alt'), ''),
      rythme          = nullif(trim(p_contenu->>'rythme'), ''),
      style           = nullif(trim(p_contenu->>'style'), ''),
      connu_assemblee = coalesce((p_contenu->>'connu_assemblee')::boolean, false),
      auteur          = nullif(trim(p_contenu->>'auteur'), ''),
      lien_partition  = nullif(trim(p_contenu->>'lien_partition'), ''),
      lien_audio      = nullif(trim(p_contenu->>'lien_audio'), ''),
      lien_video      = nullif(trim(p_contenu->>'lien_video'), '')
    where id = p_chant_id and groupe_id = v_groupe
    returning id into v_id;

    if v_id is null then
      raise exception 'Chant introuvable';
    end if;
  end if;

  delete from public.chants_rubriques where chant_id = v_id;
  insert into public.chants_rubriques (chant_id, rubrique_id)
  select v_id, r.id
  from public.rubriques r
  where r.groupe_id = v_groupe and r.id = any (v_rubriques);

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Publier une proposition (administrateur) : la fiche est créée ou
-- mise à jour, et la proposition passe au statut « publiée »
-- ---------------------------------------------------------------------
create function public.publier_proposition(p_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_prop public.propositions;
  v_id uuid;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administrateur';
  end if;

  select * into v_prop
  from public.propositions
  where id = p_id and statut = 'en_attente'
  for update;

  if not found then
    raise exception 'Cette proposition n''est plus en attente';
  end if;

  v_id := public.enregistrer_chant(v_prop.chant_id, v_prop.contenu);

  -- Un nouveau chant garde la trace de la personne qui l'a proposé
  if v_prop.chant_id is null then
    update public.chants set cree_par = v_prop.auteur_id where id = v_id;
  end if;

  update public.propositions
  set statut = 'publiee', chant_id = v_id, traite_le = now(), traite_par = auth.uid()
  where id = p_id;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Après le changement du mot de passe provisoire
-- ---------------------------------------------------------------------
create function public.mot_de_passe_change()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.membres set doit_changer_mdp = false where id = auth.uid();
$$;

revoke execute on function public.enregistrer_chant(uuid, jsonb) from public, anon;
revoke execute on function public.publier_proposition(uuid) from public, anon;
revoke execute on function public.mot_de_passe_change() from public, anon;
grant execute on function public.enregistrer_chant(uuid, jsonb) to authenticated;
grant execute on function public.publier_proposition(uuid) to authenticated;
grant execute on function public.mot_de_passe_change() to authenticated;

-- ---------------------------------------------------------------------
-- Espace de stockage des images (logo, plus tard images de fête)
-- Lecture publique ; envoi, remplacement et suppression : administrateur
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 2097152,
        array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);

create policy "images_ajout_admin" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'images' and prive.est_admin());
create policy "images_modif_admin" on storage.objects
  for update to authenticated
  using (bucket_id = 'images' and prive.est_admin())
  with check (bucket_id = 'images' and prive.est_admin());
create policy "images_suppr_admin" on storage.objects
  for delete to authenticated
  using (bucket_id = 'images' and prive.est_admin());

commit;
