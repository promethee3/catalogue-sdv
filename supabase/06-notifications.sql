-- =====================================================================
-- Catalogue SDV — Script 6 : notification des contributeurs
-- (réponse à leurs propositions) et nom affiché de l'administrateur.
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.
-- =====================================================================

begin;

-- Le contributeur a-t-il vu la réponse à sa proposition ?
alter table public.propositions
  add column vue_par_auteur boolean not null default true;

-- La publication marque la réponse comme « non vue » par l'auteur
create or replace function public.publier_proposition(p_id uuid)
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

  if v_prop.chant_id is null then
    update public.chants set cree_par = v_prop.auteur_id where id = v_id;
  end if;

  update public.propositions
  set statut = 'publiee', chant_id = v_id, traite_le = now(), traite_par = auth.uid(),
      vue_par_auteur = false
  where id = p_id;

  return v_id;
end;
$$;

-- Le contributeur marque comme vues les réponses à ses propositions
create function public.marquer_propositions_vues()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.propositions
  set vue_par_auteur = true
  where auteur_id = auth.uid() and not vue_par_auteur;
$$;

revoke execute on function public.marquer_propositions_vues() from public, anon;
grant execute on function public.marquer_propositions_vues() to authenticated;

-- Nom affiché de l'administrateur
update public.membres
set nom_affiche = 'Prométhée'
where role = 'admin' and nom_affiche = 'Administrateur';

commit;
