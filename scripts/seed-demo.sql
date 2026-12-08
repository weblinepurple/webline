-- AlerteFeu DZ : données de démo (étape interface)
-- À coller dans le SQL Editor de Supabase et exécuter d'un bloc.
-- Insère des points chauds + 2 incidents confirmés autour de Tikjda (36.45, 4.17).

-- Point chaud satellite près de Tikjda
insert into public.hotspots (latitude, longitude, detecte_le, source, position)
values (36.451, 4.171, now() - interval '2 hours', 'VIIRS_SNPP_NRT', ST_SetSRID(ST_MakePoint(4.171, 36.451), 4326));

-- Incident confirmé 1 : feu de forêt près de Tikjda
insert into public.incidents (centre, statut, nb_signalements, firms_proche, derniere_activite)
values (
  ST_SetSRID(ST_MakePoint(4.170, 36.450), 4326),
  'confirme',
  3,
  true,
  now() - interval '10 minutes'
) returning id into @incident1_id;

-- Incident confirmé 2 : feu près de Tikjda (à 1,2 km)
insert into public.incidents (centre, statut, nb_signalements, firms_proche, derniere_activite)
values (
  ST_SetSRID(ST_MakePoint(4.178, 36.458), 4326),
  'confirme',
  2,
  false,
  now() - interval '5 minutes'
);

-- Signalements associés aux incidents
insert into public.reports (user_id, incident_id, position, position_approx, type, confiance, cree_le)
select
  p.id,
  i.id,
  ST_SetSRID(ST_MakePoint(4.170, 36.450), 4326),
  false,
  'flammes',
  'normale',
  now() - interval '20 minutes'
from public.incidents i
cross join public.profiles p
where i.statut = 'confirme'
limit 1;

insert into public.reports (user_id, incident_id, position, position_approx, type, confiance, cree_le)
select
  p.id,
  i.id,
  ST_SetSRID(ST_MakePoint(4.172, 36.452), 4326),
  false,
  'fumée',
  'normale',
  now() - interval '15 minutes'
from public.incidents i
cross join public.profiles p
where i.statut = 'confirme'
limit 1;

-- Affiche les données insérées pour vérification
select 'hotspots' as table_name, count(*) as count from public.hotspots
union all
select 'incidents confirmes', count(*) from public.incidents where statut = 'confirme'
union all
select 'signalements', count(*) from public.reports;
