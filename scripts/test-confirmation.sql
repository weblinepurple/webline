-- scripts/test-confirmation.sql
-- Test des règles de confirmation (étape 6 : F7, F8, F9, T2, T3, T4)
-- Relançable sans erreur.
--
-- Prérequis : un compte utilisateur existe dans auth.users pour l'user_id ci-dessous.
-- Créer ce compte via l'app (/connexion) ou l'interface Supabase Auth avant d'exécuter.
-- L'user_id doit correspondre à une ligne dans public.profiles (créée par le trigger
-- handle_new_user ou manuellement).

DO $$
DECLARE
  v_user_id uuid := '11111111-1111-1111-1111-111111111111';
  v_incident_t2 uuid;
  v_incident_t3 uuid;
  v_incident_t4 uuid;
  v_statut text;
  v_nb_signalements int;
  v_firms_proche boolean;
  v_alert_count int;
BEGIN
  -- ============================================
  -- 1. NETTOYAGE INITIAL (idempotent)
  -- ============================================
  delete from public.incident_status_log
    where incident_id in (
      '22222222-2222-2222-2222-222222222222'::uuid,
      '33333333-3333-3333-3333-333333333333'::uuid,
      '44444444-4444-4444-4444-444444444444'::uuid,
      '55555555-5555-5555-5555-555555555555'::uuid
    );

  delete from public.reports where user_id = v_user_id;

  delete from public.incidents
    where id in (
      '22222222-2222-2222-2222-222222222222'::uuid,
      '33333333-3333-3333-3333-333333333333'::uuid,
      '44444444-4444-4444-4444-444444444444'::uuid,
      '55555555-5555-5555-5555-555555555555'::uuid
    );

  delete from public.hotspots
    where source = 'TEST_CONFIRMATION';

  delete from public.profiles where id = v_user_id;

  -- Créer le profil de test (rôle citoyen)
  insert into public.profiles (id, role, score_confiance)
  values (v_user_id, 'citoyen', 0)
  on conflict (id) do nothing;

  -- ============================================
  -- T2 : 3 signalements à moins de 500 m et 30 min
  --      => 1 seul incident, nb_signalements = 3, statut = confirme
  -- ============================================
  select public.attach_report(
    v_user_id,
    36.4502, 4.1701,
    false,
    'fumée',
    null,
    'normale',
    null
  ) into v_incident_t2;

  select public.attach_report(
    v_user_id,
    36.4498, 4.1699,
    false,
    'flammes',
    null,
    'normale',
    null
  );

  select public.attach_report(
    v_user_id,
    36.4501, 4.1703,
    false,
    'gros feu',
    null,
    'normale',
    null
  );

  select nb_signalements, statut into v_nb_signalements, v_statut
  from public.incidents where id = v_incident_t2;

  raise notice 'T2: incident=%, nb_signalements=%, statut=% (attendu: 3, confirme)',
    v_incident_t2, v_nb_signalements, v_statut;

  -- ============================================
  -- T3a : Point chaud à moins de 2 km, dans les 24h
  --      => incident confirme, firms_proche = true
  -- ============================================
  select public.attach_report(
    v_user_id,
    36.5000, 4.2000,
    false,
    'fumée',
    null,
    'normale',
    null
  ) into v_incident_t3;

  insert into public.hotspots (latitude, longitude, detecte_le, source, position)
  values (36.5001, 4.2001, now() - interval '1 hour', 'TEST_CONFIRMATION',
    ST_SetSRID(ST_MakePoint(4.2001, 36.5001), 4326));

  select public.evaluate_incident(v_incident_t3) into v_statut;
  select statut, firms_proche into v_statut, v_firms_proche
  from public.incidents where id = v_incident_t3;

  raise notice 'T3a: statut=%, firms_proche=% (attendu: confirme, true)',
    v_statut, v_firms_proche;

  -- ============================================
  -- T3b : Point chaud à plus de 2 km
  --      => incident reste non_confirme
  -- ============================================
  delete from public.reports where incident_id = v_incident_t3;
  delete from public.incidents where id = v_incident_t3;
  delete from public.hotspots where source = 'TEST_CONFIRMATION';

  select public.attach_report(
    v_user_id,
    36.5000, 4.2000,
    false,
    'fumée',
    null,
    'normale',
    null
  ) into v_incident_t3;

  -- Point chaud à ~2,7 km (au-delà de 2 km)
  insert into public.hotspots (latitude, longitude, detecte_le, source, position)
  values (36.5270, 4.2000, now() - interval '1 hour', 'TEST_CONFIRMATION',
    ST_SetSRID(ST_MakePoint(4.2000, 36.5270), 4326));

  select public.evaluate_incident(v_incident_t3) into v_statut;
  select statut into v_statut from public.incidents where id = v_incident_t3;

  raise notice 'T3b: statut=% (attendu: non_confirme)', v_statut;

  -- ============================================
  -- T3c : Point chaud vieux de plus de 24h
  --      => incident reste non_confirme
  -- ============================================
  delete from public.reports where incident_id = v_incident_t3;
  delete from public.incidents where id = v_incident_t3;
  delete from public.hotspots where source = 'TEST_CONFIRMATION';

  select public.attach_report(
    v_user_id,
    36.5000, 4.2000,
    false,
    'fumée',
    null,
    'normale',
    null
  ) into v_incident_t3;

  insert into public.hotspots (latitude, longitude, detecte_le, source, position)
  values (36.5001, 4.2001, now() - interval '30 days', 'TEST_CONFIRMATION',
    ST_SetSRID(ST_MakePoint(4.2001, 36.5001), 4326));

  select public.evaluate_incident(v_incident_t3) into v_statut;
  select statut into v_statut from public.incidents where id = v_incident_t3;

  raise notice 'T3c: statut=% (attendu: non_confirme)', v_statut;

  -- ============================================
  -- T4 : Signalement isolé reste non_confirme, aucune alerte
  -- ============================================
  select public.attach_report(
    v_user_id,
    36.6000, 4.3000,
    false,
    'fumée',
    null,
    'normale',
    null
  ) into v_incident_t4;

  select statut into v_statut from public.incidents where id = v_incident_t4;
  select count(*) into v_alert_count from public.alerts where incident_id = v_incident_t4;

  raise notice 'T4: statut=%, alertes=% (attendu: non_confirme, 0)',
    v_statut, v_alert_count;

  -- ============================================
  -- Sûreté : incident passé en 'en_cours' par un opérateur
  --      => evaluate_incident ne le modifie pas
  -- ============================================
  insert into public.incidents (id, centre, statut, nb_signalements, derniere_activite)
  values (
    '55555555-5555-5555-5555-555555555555'::uuid,
    ST_SetSRID(ST_MakePoint(4.1700, 36.4500), 4326),
    'en_cours',
    5,
    now()
  )
  on conflict (id) do update set statut = 'en_cours', nb_signalements = 5;

  select public.evaluate_incident(
    '55555555-5555-5555-5555-555555555555'::uuid
  ) into v_statut;
  select statut into v_statut
  from public.incidents where id = '55555555-5555-5555-5555-555555555555'::uuid;

  raise notice 'Sûreté: statut=% (attendu: en_cours)', v_statut;

  -- ============================================
  -- 7. NETTOYAGE FINAL
  -- ============================================
  delete from public.incident_status_log
    where incident_id in (
      v_incident_t2, v_incident_t3, v_incident_t4,
      '55555555-5555-5555-5555-555555555555'::uuid
    );

  delete from public.reports where user_id = v_user_id;
  delete from public.incidents
    where id in (
      v_incident_t2, v_incident_t3, v_incident_t4,
      '55555555-5555-5555-5555-555555555555'::uuid
    );
  delete from public.hotspots where source = 'TEST_CONFIRMATION';
  delete from public.profiles where id = v_user_id;

  raise notice 'Tests de confirmation terminés.';
END $$;
