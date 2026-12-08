-- AlerteFeu DZ : migration 003 - « Tout signalement est visible, la confirmation est humaine »
-- Prérequis : all.sql (et éventuellement 002) déjà exécutés.
-- À coller dans le SQL Editor de Supabase et exécuter d'un bloc. Rejouable.
--
-- Contenu :
--  1. Statuts : signale / en_cours / confirme / rejete / cloture (plus de promotion automatique)
--  2. Types de signalement contraints : fumee / flammes / gros_incendie
--  3. Profils : nom, prénom, e-mail, consentements, dernière position (pas de suivi permanent)
--  4. Vues publiques avec lat/lon (la carte n'a plus à décoder la géométrie)
--  5. RLS : incidents visibles sauf rejete/cloture ; insertion directe dans reports supprimée
--  6. Fonctions serveur : attach_report, evaluate_incident, set_incident_statut,
--     alert_targets, refresh_firms_proche

set search_path = public, extensions;

-- ---------------------------------------------------------------------------
-- 1. Statuts des incidents
-- ---------------------------------------------------------------------------
alter table public.incidents drop constraint if exists incidents_statut_check;

update public.incidents set statut = 'signale'  where statut = 'non_confirme';
update public.incidents set statut = 'en_cours' where statut in ('unite_en_route', 'maitrise');

alter table public.incidents alter column statut set default 'signale';
-- Marqueur explicite des données de démonstration (affiché « DÉMO » dans l'interface)
alter table public.incidents add column if not exists demo boolean not null default false;
alter table public.incidents add constraint incidents_statut_check
  check (statut in ('signale', 'en_cours', 'confirme', 'rejete', 'cloture'));

-- ---------------------------------------------------------------------------
-- 2. Types de signalement
-- ---------------------------------------------------------------------------
alter table public.reports drop constraint if exists reports_type_check;
update public.reports set type = 'fumee'         where type in ('fumée', 'fumee', 'Fumée');
update public.reports set type = 'gros_incendie' where type in ('gros feu', 'gros_feu', 'gros incendie');
update public.reports set type = 'flammes'       where type not in ('fumee', 'flammes', 'gros_incendie');
alter table public.reports add constraint reports_type_check
  check (type in ('fumee', 'flammes', 'gros_incendie'));

create index if not exists idx_reports_user_date on public.reports (user_id, cree_le desc);
create index if not exists idx_reports_incident on public.reports (incident_id);

-- ---------------------------------------------------------------------------
-- 3. Profils : identité, consentements, dernière position
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists nom text;
alter table public.profiles add column if not exists prenom text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists consent_geoloc boolean not null default false;
alter table public.profiles add column if not exists consent_photos boolean not null default false;
alter table public.profiles add column if not exists consent_le timestamptz;
alter table public.profiles add column if not exists derniere_position geometry(Point, 4326);
alter table public.profiles add column if not exists position_maj timestamptz;
alter table public.profiles add column if not exists cree_le timestamptz default now();

create index if not exists idx_profiles_position on public.profiles using gist (derniere_position);
create unique index if not exists idx_profiles_code_liaison on public.profiles (code_liaison) where code_liaison is not null;

-- Le trigger d'inscription recopie les métadonnées envoyées par le formulaire
create or replace function public.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_geo boolean := coalesce((v_meta->>'consent_geoloc')::boolean, false);
  v_photo boolean := coalesce((v_meta->>'consent_photos')::boolean, false);
begin
  insert into public.profiles (id, role, score_confiance, nom, prenom, email,
                               consent_geoloc, consent_photos, consent_le)
  values (new.id, 'citoyen', 0,
          nullif(trim(v_meta->>'nom'), ''), nullif(trim(v_meta->>'prenom'), ''), new.email,
          v_geo, v_photo, case when v_geo or v_photo then now() end)
  on conflict (id) do update
    set nom = coalesce(excluded.nom, public.profiles.nom),
        prenom = coalesce(excluded.prenom, public.profiles.prenom),
        email = coalesce(excluded.email, public.profiles.email);
  return new;
end;
$$;

-- Rattrapage pour les comptes existants
update public.profiles p
set email = u.email,
    nom = coalesce(p.nom, nullif(trim(u.raw_user_meta_data->>'nom'), '')),
    prenom = coalesce(p.prenom, nullif(trim(u.raw_user_meta_data->>'prenom'), ''))
from auth.users u
where u.id = p.id and (p.email is null or p.nom is null or p.prenom is null);

-- ---------------------------------------------------------------------------
-- 4. Vues publiques (sans identité ni photo)
-- ---------------------------------------------------------------------------
drop view if exists public.public_incidents;
create view public.public_incidents as
select i.id,
       ST_Y(i.centre) as lat,
       ST_X(i.centre) as lon,
       i.statut,
       i.nb_signalements,
       i.firms_proche,
       i.vent_dir_from,
       i.vent_kmh,
       i.cree_le,
       i.derniere_activite,
       i.demo,
       (select r.type from public.reports r
         where r.incident_id = i.id
         order by case r.type when 'gros_incendie' then 3 when 'flammes' then 2 else 1 end desc
         limit 1) as type_principal
from public.incidents i
where i.statut not in ('rejete', 'cloture');

grant select on public.public_incidents to anon, authenticated;

drop view if exists public.public_reports;
create view public.public_reports as
select r.id, r.incident_id, ST_Y(r.position) as lat, ST_X(r.position) as lon,
       r.position_approx, r.type, r.cree_le
from public.reports r
join public.incidents i on i.id = r.incident_id
where i.statut not in ('rejete', 'cloture');

grant select on public.public_reports to anon, authenticated;

create or replace view public.public_hotspots as
select id, latitude as lat, longitude as lon, detecte_le, source
from public.hotspots
where detecte_le > now() - interval '48 hours';

grant select on public.public_hotspots to anon, authenticated;


-- Vues opérateur (lues uniquement côté serveur avec la clé service, jamais exposées au navigateur)
drop view if exists public.operator_incidents;
create view public.operator_incidents as
select i.id, ST_Y(i.centre) as lat, ST_X(i.centre) as lon, i.statut, i.nb_signalements,
       i.firms_proche, i.vent_dir_from, i.vent_kmh, i.cree_le, i.derniere_activite, i.demo,
       (select r.type from public.reports r where r.incident_id = i.id
         order by case r.type when 'gros_incendie' then 3 when 'flammes' then 2 else 1 end desc
         limit 1) as type_principal
from public.incidents i;

drop view if exists public.operator_reports;
create view public.operator_reports as
select r.id, r.incident_id, r.user_id, ST_Y(r.position) as lat, ST_X(r.position) as lon,
       r.position_approx, r.type, r.photo_path, r.confiance, r.cree_le,
       p.nom, p.prenom, p.email, p.bloque, p.role
from public.reports r
left join public.profiles p on p.id = r.user_id;

revoke all on public.operator_incidents from public, anon, authenticated;
revoke all on public.operator_reports from public, anon, authenticated;
grant select on public.operator_incidents to service_role;
grant select on public.operator_reports to service_role;

-- ---------------------------------------------------------------------------
-- 5. RLS
-- ---------------------------------------------------------------------------
-- Tout signalement non rejeté/clôturé est visible (nécessaire aussi pour le Realtime)
drop policy if exists incidents_read_confirmed on public.incidents;
drop policy if exists incidents_read_public on public.incidents;
create policy incidents_read_public on public.incidents
  for select using (statut not in ('rejete', 'cloture'));

-- L'insertion passe exclusivement par /api/reports (clé service) : validation, quota, blocage
drop policy if exists reports_insert_own on public.reports;
drop policy if exists storage_upload_own on storage.objects;

-- ---------------------------------------------------------------------------
-- 6. Fonctions serveur (exécutables uniquement par service_role)
-- ---------------------------------------------------------------------------

-- FIRMS = information complémentaire uniquement : jamais de confirmation automatique
drop function if exists public.evaluate_incident(uuid);
create function public.evaluate_incident(p_incident_id uuid) returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_statut text;
  v_centre geometry;
  v_hotspot boolean;
begin
  select statut, centre into v_statut, v_centre from public.incidents where id = p_incident_id;
  if v_statut is null then
    return null;
  end if;

  select exists (
    select 1 from public.hotspots h
    where ST_DWithin(h.position::geography, v_centre::geography, 2000)
      and h.detecte_le > now() - interval '24 hours'
  ) into v_hotspot;

  update public.incidents set firms_proche = v_hotspot where id = p_incident_id;
  return v_statut;
end;
$$;

-- Regroupement 500 m / 30 min ; un signalement isolé crée un incident « signale » visible
create or replace function public.attach_report(
  p_user_id uuid,
  p_lat double precision,
  p_lon double precision,
  p_position_approx boolean,
  p_type text,
  p_photo_path text,
  p_confiance text,
  p_score_ia numeric
) returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_incident_id uuid;
  v_centre geometry(Point, 4326);
begin
  v_centre := ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326);

  select id into v_incident_id
  from public.incidents
  where statut in ('signale', 'en_cours', 'confirme')
    and derniere_activite > now() - interval '30 minutes'
    and ST_DWithin(centre::geography, v_centre::geography, 500)
  order by ST_Distance(centre::geography, v_centre::geography)
  limit 1;

  if v_incident_id is null then
    insert into public.incidents (centre, statut, nb_signalements, derniere_activite)
    values (v_centre, 'signale', 1, now())
    returning id into v_incident_id;
  else
    update public.incidents
    set nb_signalements = nb_signalements + 1,
        derniere_activite = now()
    where id = v_incident_id;
  end if;

  insert into public.reports (user_id, incident_id, position, position_approx, type, photo_path, confiance, score_ia)
  values (p_user_id, v_incident_id, v_centre, p_position_approx, p_type, p_photo_path,
          coalesce(p_confiance, 'normale'), p_score_ia);

  perform public.evaluate_incident(v_incident_id);
  return v_incident_id;
end;
$$;

-- Changement de statut par un opérateur, tracé dans incident_status_log
create or replace function public.set_incident_statut(
  p_incident_id uuid,
  p_statut text,
  p_operateur_id uuid
) returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_ancien text;
begin
  if p_statut not in ('signale', 'en_cours', 'confirme', 'rejete', 'cloture') then
    raise exception 'Statut invalide : %', p_statut;
  end if;

  select statut into v_ancien from public.incidents where id = p_incident_id for update;
  if v_ancien is null then
    raise exception 'Incident introuvable';
  end if;
  if v_ancien = p_statut then
    return v_ancien;
  end if;

  update public.incidents
  set statut = p_statut, derniere_activite = now()
  where id = p_incident_id;

  insert into public.incident_status_log (incident_id, ancien_statut, nouveau_statut, operateur_id)
  values (p_incident_id, v_ancien, p_statut, p_operateur_id);

  return p_statut;
end;
$$;

-- Destinataires d'une alerte : comptes liés à Telegram, non bloqués,
--  - à moins de 5 km avec une position récente (< 12 h) et consentement géoloc,
--  - ou propriétaires d'une zone surveillée (polygone + tampon) contenant l'incident.
-- Les destinataires déjà alertés pour cet incident sont exclus.
create or replace function public.alert_targets(p_incident_id uuid, p_rayon_m integer default 5000)
returns table (profile_id uuid, chat_id text, distance_m double precision, motif text)
language sql
security definer
stable
set search_path = public, extensions
as $$
  with inc as (select centre from public.incidents where id = p_incident_id),
  proches as (
    select p.id, p.messagerie_id,
           ST_Distance(p.derniere_position::geography, inc.centre::geography) as d,
           'proximite'::text as motif
    from public.profiles p, inc
    where p.messagerie_id is not null
      and not coalesce(p.bloque, false)
      and p.consent_geoloc
      and p.derniere_position is not null
      and p.position_maj > now() - interval '12 hours'
      and ST_DWithin(p.derniere_position::geography, inc.centre::geography, p_rayon_m)
  ),
  zones as (
    select p.id, p.messagerie_id,
           ST_Distance(w.polygone::geography, inc.centre::geography) as d,
           ('zone:' || coalesce(w.nom, 'sans nom'))::text as motif
    from public.watch_zones w
    join public.profiles p on p.id = w.proprietaire, inc
    where p.messagerie_id is not null
      and not coalesce(p.bloque, false)
      and ST_DWithin(w.polygone::geography, inc.centre::geography, coalesce(w.tampon_km, 10) * 1000)
  ),
  tous as (select * from proches union all select * from zones)
  select distinct on (t.id) t.id, t.messagerie_id, t.d, t.motif
  from tous t
  where not exists (
    select 1 from public.alerts a where a.destinataire = t.id and a.incident_id = p_incident_id
  )
  order by t.id, t.d;
$$;

-- Après import FIRMS : recalcule firms_proche pour les incidents actifs
create or replace function public.refresh_firms_proche() returns integer
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_n integer;
begin
  update public.incidents i
  set firms_proche = exists (
    select 1 from public.hotspots h
    where ST_DWithin(h.position::geography, i.centre::geography, 2000)
      and h.detecte_le > now() - interval '24 hours'
  )
  where i.statut not in ('rejete', 'cloture');
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- Position de l'utilisateur, mise à jour à l'ouverture de l'app (jamais en continu)
create or replace function public.set_user_position(p_user_id uuid, p_lat double precision, p_lon double precision)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update public.profiles
  set derniere_position = ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326),
      position_maj = now()
  where id = p_user_id and consent_geoloc;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.attach_report(uuid, double precision, double precision, boolean, text, text, text, numeric)',
    'public.evaluate_incident(uuid)',
    'public.set_incident_statut(uuid, text, uuid)',
    'public.alert_targets(uuid, integer)',
    'public.refresh_firms_proche()',
    'public.set_user_position(uuid, double precision, double precision)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;

-- Realtime sur incidents (idempotent)
do $$
begin
  alter publication supabase_realtime add table public.incidents;
exception
  when duplicate_object then null;
end;
$$;
