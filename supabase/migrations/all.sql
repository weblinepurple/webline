-- AlerteFeu DZ : migration complète (étape 2)
-- À coller dans le SQL Editor de Supabase, puis exécuter d'un bloc.
-- Tous les fichiers de migration sont fusionnés dans ce seul fichier.

-- 1. Extension PostGIS dans le schéma extensions
create extension if not exists postgis with schema extensions;

-- 2. Table profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id),
  role text not null default 'citoyen' check (role in ('citoyen','entreprise','operateur')),
  messagerie_id text,
  bloque boolean default false,
  score_confiance int default 0,
  code_liaison text
);

-- 3. Table incidents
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

-- 4. Table reports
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

-- 5. Table hotspots (correction du plan : latitude/longitude/detecte_le)
create table if not exists public.hotspots (
  id bigserial primary key,
  latitude double precision not null,
  longitude double precision not null,
  detecte_le timestamptz not null,
  source text,
  position geometry(Point,4326) not null,
  unique (latitude, longitude, detecte_le)
);

-- 6. Table watch_zones
create table if not exists public.watch_zones (
  id uuid primary key default gen_random_uuid(),
  proprietaire uuid references public.profiles(id),
  nom text,
  polygone geometry(Polygon,4326),
  tampon_km int default 10
);

-- 7. Table alerts
create table if not exists public.alerts (
  id bigserial primary key,
  destinataire uuid,
  incident_id uuid references public.incidents(id),
  envoye_le timestamptz default now(),
  unique (destinataire, incident_id)
);

-- 8. Table demo_routes
create table if not exists public.demo_routes (
  id uuid primary key default gen_random_uuid(),
  nom text,
  geojson jsonb,
  calcule_le timestamptz default now()
);

-- 9. Table incident_status_log (traçabilité F11)
create table if not exists public.incident_status_log (
  id bigserial primary key default gen_random_uuid(),
  incident_id uuid references public.incidents(id),
  ancien_statut text,
  nouveau_statut text,
  operateur_id uuid references public.profiles(id),
  cree_le timestamptz default now()
);

-- 10. Vue publique : incidents confirmés sans photo ni identité
create or replace view public.public_incidents as
select i.id, i.centre, i.statut, i.nb_signalements, i.firms_proche, i.vent_dir_from, i.vent_kmh, i.cree_le, i.derniere_activite
from public.incidents i
where i.statut = 'confirme';

-- 11. Index GiST sur toutes les colonnes de géométrie
create index if not exists idx_incidents_centre on public.incidents using gist(centre);
create index if not exists idx_reports_position on public.reports using gist(position);
create index if not exists idx_hotspots_position on public.hotspots using gist(position);
create index if not exists idx_watch_zones_polygone on public.watch_zones using gist(polygone);

-- 12. Fonction helper is_operateur() en security definer (évite la récursion RLS)
create or replace function public.is_operateur() returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_role text;
begin
  select role into v_role from public.profiles where id = auth.uid();
  return v_role = 'operateur';
exception
  when others then return false;
end;
$$;

-- 13. Fonction attach_report(...) en security definer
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

  -- Chercher un incident ouvert à moins de 500 m et 30 min
  select id into v_incident_id
  from public.incidents
  where statut in ('non_confirme','confirme')
    and derniere_activite > now() - interval '30 minutes'
    and ST_DWithin(centre::geography, v_centre::geography, 500)
  order by ST_Distance(centre::geography, v_centre::geography)
  limit 1;

  if v_incident_id is null then
    -- Créer un nouvel incident
    insert into public.incidents (centre, statut, nb_signalements, derniere_activite)
    values (v_centre, 'non_confirme', 1, now())
    returning id into v_incident_id;
  else
    -- Mettre à jour l'incident existant
    update public.incidents
    set nb_signalements = nb_signalements + 1,
        derniere_activite = now()
    where id = v_incident_id;
  end if;

  -- Insérer le signalement
  insert into public.reports (user_id, incident_id, position, position_approx, type, photo_path, confiance, score_ia)
  values (p_user_id, v_incident_id, v_centre, p_position_approx, p_type, p_photo_path, p_confiance, p_score_ia);

  -- Évaluer la confirmation après chaque signalement
  perform public.evaluate_incident(v_incident_id);

  return v_incident_id;
end;
$$;

-- 14. Fonction evaluate_incident(id) en security definer
create or replace function public.evaluate_incident(p_incident_id uuid) returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_nb_signalements int;
  v_has_hotspot boolean;
  v_current_statut text;
begin
  select statut, nb_signalements into v_current_statut, v_nb_signalements
  from public.incidents where id = p_incident_id;

  if v_current_statut = 'confirme' then
    return v_current_statut;
  end if;

  -- 3 signalements ou plus
  if v_nb_signalements >= 3 then
    update public.incidents
    set statut = 'confirme', derniere_activite = now()
    where id = p_incident_id;
    return 'confirme';
  end if;

  -- Point chaud FIRMS à moins de 2 km dans les 24 h
  select exists (
    select 1 from public.hotspots h
    where ST_DWithin(h.position::geography, (select centre from public.incidents where id = p_incident_id)::geography, 2000)
      and h.detecte_le > now() - interval '24 hours'
  ) into v_has_hotspot;

  if v_has_hotspot then
    update public.incidents
    set statut = 'confirme', firms_proche = true, derniere_activite = now()
    where id = p_incident_id;
    return 'confirme';
  end if;

  return v_current_statut;
end;
$$;

-- 15. Trigger : créer une ligne profiles à chaque nouvel utilisateur auth.users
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

-- 16. Requête pour créer les lignes profiles manquantes pour les comptes existants
insert into public.profiles (id, role, score_confiance)
select u.id, 'citoyen', 0
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null;

-- 17. RLS sur toutes les tables
alter table public.profiles enable row level security;
alter table public.incidents enable row level security;
alter table public.reports enable row level security;
alter table public.hotspots enable row level security;
alter table public.watch_zones enable row level security;
alter table public.alerts enable row level security;
alter table public.demo_routes enable row level security;
alter table public.incident_status_log enable row level security;

-- RLS : profiles
create policy profiles_own on public.profiles
for all using (auth.uid() = id);

-- RLS : incidents — citoyen lit les confirmés ; opérateur lit tout
create policy incidents_read_confirmed on public.incidents
for select using (statut = 'confirme');
create policy incidents_operator_all on public.incidents
for all using (public.is_operateur());

-- RLS : reports — citoyen lit/écrit ses propres reports ; opérateur lit tout
create policy reports_own on public.reports
for all using (auth.uid() = user_id);
create policy reports_operator_read on public.reports
for select using (public.is_operateur());

-- RLS : hotspots — lecture publique
create policy hotspots_read_all on public.hotspots
for select using (true);

-- RLS : watch_zones — propriétaire gère ; opérateur lit tout
create policy watch_zones_owner on public.watch_zones
for all using (auth.uid() = proprietaire);
create policy watch_zones_operator_read on public.watch_zones
for select using (public.is_operateur());

-- RLS : alerts — lecture par destinataire ; opérateur lit tout
create policy alerts_own on public.alerts
for select using (auth.uid() = destinataire);
create policy alerts_operator_read on public.alerts
for select using (public.is_operateur());

-- RLS : demo_routes — opérateur uniquement
create policy demo_routes_operator on public.demo_routes
for all using (public.is_operateur());

-- RLS : incident_status_log — opérateur uniquement
create policy incident_status_log_operator on public.incident_status_log
for all using (public.is_operateur());

-- RLS : vue public_incidents — lecture publique
create policy public_incidents_read on public.public_incidents
for select using (true);

-- 18. Storage : bucket privé report-photos
insert into storage.buckets (id, name, public)
values ('report-photos', 'report-photos', false)
on conflict (id) do nothing;

create policy storage_upload_own on storage.objects
for insert with auth.uid()::text = (storage.foldername(name))[1];

create policy storage_read_operator on storage.objects
for select using (public.is_operateur());

-- 19. Activer Realtime sur la table incidents
alter publication supabase_realtime add table public.incidents;
