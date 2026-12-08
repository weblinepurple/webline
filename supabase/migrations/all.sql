-- AlerteFeu DZ : migration complète (étape 2), version corrigée et rejouable
-- À coller dans le SQL Editor de Supabase, puis exécuter d'un bloc.

set search_path = public, extensions;

-- 1. Extension PostGIS
create extension if not exists postgis with schema extensions;

-- 2. Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'citoyen' check (role in ('citoyen','entreprise','operateur')),
  messagerie_id text,
  bloque boolean default false,
  score_confiance int default 0,
  code_liaison text
);

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  centre geometry(Point,4326) not null,
  statut text not null default 'non_confirme' check (statut in ('non_confirme','confirme','unite_en_route','en_cours','maitrise','cloture','rejete')),
  nb_signalements int default 1,
  firms_proche boolean default false,
  vent_dir_from numeric,
  vent_kmh numeric,
  cree_le timestamptz default now(),
  derniere_activite timestamptz default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id),
  incident_id uuid references public.incidents(id),
  position geometry(Point,4326) not null,
  position_approx boolean default false,
  type text not null,
  photo_path text,
  confiance text default 'normale' check (confiance in ('normale','faible')),
  score_ia numeric,
  cree_le timestamptz default now()
);

create table if not exists public.hotspots (
  id bigserial primary key,
  latitude double precision not null,
  longitude double precision not null,
  detecte_le timestamptz not null,
  source text,
  position geometry(Point,4326),
  unique (latitude, longitude, detecte_le)
);

create table if not exists public.watch_zones (
  id uuid primary key default gen_random_uuid(),
  proprietaire uuid references public.profiles(id),
  nom text,
  polygone geometry(Polygon,4326),
  tampon_km int default 10
);

create table if not exists public.alerts (
  id bigserial primary key,
  destinataire uuid,
  incident_id uuid references public.incidents(id),
  envoye_le timestamptz default now(),
  unique (destinataire, incident_id)
);

create table if not exists public.demo_routes (
  id uuid primary key default gen_random_uuid(),
  nom text,
  geojson jsonb,
  calcule_le timestamptz default now()
);

create table if not exists public.incident_status_log (
  id bigserial primary key,
  incident_id uuid references public.incidents(id),
  ancien_statut text,
  nouveau_statut text,
  operateur_id uuid references public.profiles(id),
  cree_le timestamptz default now()
);

-- 3. Le champ position des points chauds est calculé automatiquement
create or replace function public.set_hotspot_position() returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  new.position := ST_SetSRID(ST_MakePoint(new.longitude, new.latitude), 4326);
  return new;
end;
$$;

drop trigger if exists hotspots_set_position on public.hotspots;
create trigger hotspots_set_position
before insert or update on public.hotspots
for each row execute function public.set_hotspot_position();

-- 4. Vue publique : incidents confirmés, sans photo ni identité
create or replace view public.public_incidents as
select i.id, i.centre, i.statut, i.nb_signalements, i.firms_proche,
       i.vent_dir_from, i.vent_kmh, i.cree_le, i.derniere_activite
from public.incidents i
where i.statut = 'confirme';

grant select on public.public_incidents to anon, authenticated;

-- 5. Index GiST
create index if not exists idx_incidents_centre on public.incidents using gist(centre);
create index if not exists idx_reports_position on public.reports using gist(position);
create index if not exists idx_hotspots_position on public.hotspots using gist(position);
create index if not exists idx_watch_zones_polygone on public.watch_zones using gist(polygone);

-- 6. Helpers de rôle (security definer : évitent la récursion RLS)
create or replace function public.is_operateur() returns boolean
language sql
security definer
stable
set search_path = public, extensions
as $$
  select coalesce((select role = 'operateur' from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.peut_gerer_zones() returns boolean
language sql
security definer
stable
set search_path = public, extensions
as $$
  select coalesce((select role in ('entreprise','operateur') from public.profiles where id = auth.uid()), false);
$$;

-- 7. evaluate_incident : ne touche qu'aux incidents non confirmés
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

-- 8. attach_report : regroupement 500 m / 30 min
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
  v_centre geometry(Point,4326);
begin
  v_centre := ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326);

  select id into v_incident_id
  from public.incidents
  where statut in ('non_confirme','confirme')
    and derniere_activite > now() - interval '30 minutes'
    and ST_DWithin(centre::geography, v_centre::geography, 500)
  order by ST_Distance(centre::geography, v_centre::geography)
  limit 1;

  if v_incident_id is null then
    insert into public.incidents (centre, statut, nb_signalements, derniere_activite)
    values (v_centre, 'non_confirme', 1, now())
    returning id into v_incident_id;
  else
    update public.incidents
    set nb_signalements = nb_signalements + 1,
        derniere_activite = now()
    where id = v_incident_id;
  end if;

  insert into public.reports (user_id, incident_id, position, position_approx, type, photo_path, confiance, score_ia)
  values (p_user_id, v_incident_id, v_centre, p_position_approx, p_type, p_photo_path, coalesce(p_confiance,'normale'), p_score_ia);

  perform public.evaluate_incident(v_incident_id);

  return v_incident_id;
end;
$$;

-- Ces fonctions ne sont appelables que par le serveur (clé secrète), jamais par le navigateur
revoke execute on function public.attach_report(uuid, double precision, double precision, boolean, text, text, text, numeric) from public, anon, authenticated;
revoke execute on function public.evaluate_incident(uuid) from public, anon, authenticated;
grant execute on function public.attach_report(uuid, double precision, double precision, boolean, text, text, text, numeric) to service_role;
grant execute on function public.evaluate_incident(uuid) to service_role;

-- 9. Trigger : un profil citoyen à chaque nouvel utilisateur
create or replace function public.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  insert into public.profiles (id, role, score_confiance)
  values (new.id, 'citoyen', 0)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Profils manquants pour les comptes déjà créés
insert into public.profiles (id, role, score_confiance)
select u.id, 'citoyen', 0
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null;

-- 10. RLS
alter table public.profiles enable row level security;
alter table public.incidents enable row level security;
alter table public.reports enable row level security;
alter table public.hotspots enable row level security;
alter table public.watch_zones enable row level security;
alter table public.alerts enable row level security;
alter table public.demo_routes enable row level security;
alter table public.incident_status_log enable row level security;

-- profiles : un utilisateur lit son profil mais ne peut PAS le modifier (sinon il se donnerait le rôle opérateur)
drop policy if exists profiles_own on public.profiles;
drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_operator_all on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (auth.uid() = id);
create policy profiles_operator_all on public.profiles
  for all using (public.is_operateur()) with check (public.is_operateur());

-- incidents
drop policy if exists incidents_read_confirmed on public.incidents;
drop policy if exists incidents_operator_all on public.incidents;
create policy incidents_read_confirmed on public.incidents
  for select using (statut = 'confirme');
create policy incidents_operator_all on public.incidents
  for all using (public.is_operateur()) with check (public.is_operateur());

-- reports
drop policy if exists reports_own on public.reports;
drop policy if exists reports_select_own on public.reports;
drop policy if exists reports_insert_own on public.reports;
drop policy if exists reports_operator_read on public.reports;
create policy reports_select_own on public.reports
  for select using (auth.uid() = user_id);
create policy reports_insert_own on public.reports
  for insert with check (auth.uid() = user_id);
create policy reports_operator_read on public.reports
  for select using (public.is_operateur());

-- hotspots : lecture publique
drop policy if exists hotspots_read_all on public.hotspots;
create policy hotspots_read_all on public.hotspots
  for select using (true);

-- watch_zones : seules les entreprises (et opérateurs) gèrent leurs zones
drop policy if exists watch_zones_owner on public.watch_zones;
drop policy if exists watch_zones_operator_read on public.watch_zones;
create policy watch_zones_owner on public.watch_zones
  for all using (auth.uid() = proprietaire)
  with check (auth.uid() = proprietaire and public.peut_gerer_zones());
create policy watch_zones_operator_read on public.watch_zones
  for select using (public.is_operateur());

-- alerts
drop policy if exists alerts_own on public.alerts;
drop policy if exists alerts_operator_read on public.alerts;
create policy alerts_own on public.alerts
  for select using (auth.uid() = destinataire);
create policy alerts_operator_read on public.alerts
  for select using (public.is_operateur());

-- demo_routes : lecture pour tous, écriture opérateur
drop policy if exists demo_routes_operator on public.demo_routes;
drop policy if exists demo_routes_read on public.demo_routes;
create policy demo_routes_read on public.demo_routes
  for select using (true);
create policy demo_routes_operator on public.demo_routes
  for all using (public.is_operateur()) with check (public.is_operateur());

-- incident_status_log : opérateur uniquement
drop policy if exists incident_status_log_operator on public.incident_status_log;
create policy incident_status_log_operator on public.incident_status_log
  for all using (public.is_operateur()) with check (public.is_operateur());

-- 11. Storage : bucket privé report-photos
insert into storage.buckets (id, name, public)
values ('report-photos', 'report-photos', false)
on conflict (id) do nothing;

drop policy if exists storage_upload_own on storage.objects;
create policy storage_upload_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'report-photos' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists storage_read_operator on storage.objects;
create policy storage_read_operator on storage.objects
  for select to authenticated
  using (bucket_id = 'report-photos' and public.is_operateur());

-- 12. Realtime sur incidents
do $$
begin
  alter publication supabase_realtime add table public.incidents;
exception
  when duplicate_object then null;
end;
$$;
