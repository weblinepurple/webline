-- Planifie l'appel de /api/cron/tick toutes les 15 minutes depuis Supabase (pg_cron + pg_net, offre gratuite).
-- 1. Dashboard Supabase > Database > Extensions : activer pg_cron et pg_net.
-- 2. Remplacer <APP_URL> et <CRON_SECRET> ci-dessous (ne pas committer la version remplie), puis exécuter.
select cron.unschedule('alertefeu-tick') where exists (select 1 from cron.job where jobname = 'alertefeu-tick');
select cron.schedule(
  'alertefeu-tick',
  '*/15 * * * *',
  $$ select net.http_get(
       url := '<APP_URL>/api/cron/tick',
       headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>'),
       timeout_milliseconds := 30000
     ); $$
);
