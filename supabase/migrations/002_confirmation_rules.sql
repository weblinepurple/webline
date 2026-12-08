-- ⚠️ REMPLACÉE par 003_signalement_visible.sql (plus de confirmation automatique). Ne pas exécuter seule.

-- AlerteFeu DZ : migration 002 - Règles de confirmation (étape 6)
-- À coller dans le SQL Editor de Supabase, puis exécuter d'un bloc.
-- Modifie evaluate_incident pour ajouter l'audit dans incident_status_log
-- quand un incident passe à 'confirme'.

drop function if exists public.evaluate_incident(uuid);

create or replace function public.evaluate_incident(p_incident_id uuid) returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_nb int;
  v_statut text;
  v_centre geometry;
  v_hotspot boolean;
begin
  select statut, nb_signalements, centre into v_statut, v_nb, v_centre
  from public.incidents where id = p_incident_id;

  if v_statut is null then
    return null;
  end if;

  -- Ne jamais rétrograder ni toucher un incident dont le statut a été posé par un opérateur
  if v_statut <> 'non_confirme' then
    return v_statut;
  end if;

  -- Point chaud à moins de 2 km dans les 24 dernières heures
  select exists (
    select 1 from public.hotspots h
    where ST_DWithin(h.position::geography, v_centre::geography, 2000)
      and h.detecte_le > now() - interval '24 hours'
  ) into v_hotspot;

  if v_hotspot then
    update public.incidents
    set firms_proche = true
    where id = p_incident_id;
  end if;

  -- Confirmation : 3 signalements ou point chaud proche et récent
  if v_nb >= 3 or v_hotspot then
    -- Audit de traçabilité (F11)
    insert into public.incident_status_log (incident_id, ancien_statut, nouveau_statut, operateur_id, cree_le)
    values (p_incident_id, v_statut, 'confirme', null, now());

    update public.incidents
    set statut = 'confirme', derniere_activite = now()
    where id = p_incident_id;
    return 'confirme';
  end if;

  return v_statut;
end;
$$;

-- Revoke/grant pour restreindre l'exécution au service_role uniquement
revoke execute on function public.evaluate_incident(uuid) from public, anon, authenticated;
grant execute on function public.evaluate_incident(uuid) to service_role;
