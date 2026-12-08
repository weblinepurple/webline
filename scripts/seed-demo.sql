-- AlerteFeu DZ : données de DÉMONSTRATION (corrige l'ancien script invalide en PostgreSQL)
-- Prérequis : all.sql puis 003_signalement_visible.sql.
-- Toutes les lignes créées ici portent incidents.demo = true (affichées « DÉMO » dans l'app)
-- ou hotspots.source = 'DEMO'. Rejouable : le script efface d'abord les anciennes données de démo.
--
-- Pour supprimer la démo :   delete from public.reports where incident_id in (select id from public.incidents where demo);
--                            delete from public.incident_status_log where incident_id in (select id from public.incidents where demo);
--                            delete from public.alerts where incident_id in (select id from public.incidents where demo);
--                            delete from public.incidents where demo;  delete from public.hotspots where source = 'DEMO';

set search_path = public, extensions;

delete from public.reports where incident_id in (select id from public.incidents where demo);
delete from public.incident_status_log where incident_id in (select id from public.incidents where demo);
delete from public.alerts where incident_id in (select id from public.incidents where demo);
delete from public.incidents where demo;
delete from public.hotspots where source = 'DEMO';

-- Point chaud satellite fictif près de Tikjda (Bouira)
insert into public.hotspots (latitude, longitude, detecte_le, source)
values (36.451, 4.171, now() - interval '2 hours', 'DEMO')
on conflict do nothing;

with nouveaux as (
  insert into public.incidents (centre, statut, nb_signalements, firms_proche, vent_dir_from, vent_kmh, derniere_activite, cree_le, demo)
  values
    -- Confirmé par un opérateur (Tikjda)
    (ST_SetSRID(ST_MakePoint(4.170, 36.450), 4326), 'confirme', 2, true, 290, 24, now() - interval '10 minutes', now() - interval '50 minutes', true),
    -- En cours de traitement (Yakouren, Tizi Ouzou)
    (ST_SetSRID(ST_MakePoint(4.437, 36.733), 4326), 'en_cours', 1, false, 270, 18, now() - interval '20 minutes', now() - interval '25 minutes', true),
    -- Simple signalement non vérifié (Chréa, Blida)
    (ST_SetSRID(ST_MakePoint(2.880, 36.425), 4326), 'signale', 1, false, 300, 12, now() - interval '5 minutes', now() - interval '5 minutes', true)
  returning id, centre, statut
)
insert into public.reports (user_id, incident_id, position, position_approx, type, confiance, cree_le)
select null::uuid, n.id, n.centre, false,
       case n.statut when 'confirme' then 'gros_incendie' when 'en_cours' then 'flammes' else 'fumee' end,
       'normale', now() - interval '30 minutes'
from nouveaux n
union all
-- 2e déclaration regroupée sur l'incident confirmé
select null::uuid, n.id, ST_SetSRID(ST_MakePoint(4.172, 36.452), 4326), false, 'flammes', 'normale', now() - interval '15 minutes'
from nouveaux n where n.statut = 'confirme';

select statut, nb_signalements, demo from public.incidents where demo order by statut;
