-- Vérifie les règles de la migration 003 (à exécuter dans le SQL Editor, rejouable, ne laisse rien en base)
-- Attendu : un seul signalement crée un incident « signale » visible dans public_incidents,
--           un 2e à < 500 m est regroupé, 3 signalements ou un point chaud NE confirment PAS.
do $$
declare
  v1 uuid; v2 uuid; v3 uuid; v_statut text; v_nb int; v_visible boolean;
begin
  v1 := public.attach_report(null, 35.0001, 1.0001, false, 'fumee', null, 'normale', null);
  select statut into v_statut from public.incidents where id = v1;
  assert v_statut = 'signale', 'Un signalement isolé doit être « signale » : ' || v_statut;
  select exists(select 1 from public.public_incidents where id = v1) into v_visible;
  assert v_visible, 'Un signalement isolé doit être visible publiquement';

  v2 := public.attach_report(null, 35.0010, 1.0010, false, 'flammes', null, 'normale', null);
  v3 := public.attach_report(null, 35.0012, 1.0008, false, 'gros_incendie', null, 'normale', null);
  assert v2 = v1 and v3 = v1, 'Les signalements à < 500 m doivent être regroupés';
  select statut, nb_signalements into v_statut, v_nb from public.incidents where id = v1;
  assert v_nb = 3, 'nb_signalements attendu 3';
  assert v_statut = 'signale', '3 signalements ne doivent PAS confirmer automatiquement';

  insert into public.hotspots (latitude, longitude, detecte_le, source) values (35.0005, 1.0005, now(), 'TEST');
  perform public.evaluate_incident(v1);
  select statut into v_statut from public.incidents where id = v1;
  assert v_statut = 'signale', 'FIRMS ne doit PAS confirmer automatiquement';
  assert (select firms_proche from public.incidents where id = v1), 'firms_proche doit passer à true';

  perform public.set_incident_statut(v1, 'confirme', null);
  assert (select count(*) from public.incident_status_log where incident_id = v1) = 1, 'Le changement doit être journalisé';

  raise notice 'OK : toutes les règles sont respectées';
  raise exception 'ROLLBACK_VOLONTAIRE';
exception when others then
  if sqlerrm = 'ROLLBACK_VOLONTAIRE' then
    raise notice 'Test terminé, données annulées.';
  else
    raise;
  end if;
end;
$$;
