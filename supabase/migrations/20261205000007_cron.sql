-- Scheduled jobs. Skipped where pg_cron is unavailable (e.g. local test databases).
-- Before the events job can run, set (once, per environment):
--   insert into public.app_settings values ('discover_events_url', 'https://<ref>.supabase.co/functions/v1/discover-events');
--   select vault.create_secret('<CRON_SECRET>', 'cron_secret');

do $outer$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron not available, skipping scheduled jobs';
    return;
  end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net;

  -- 1 August 00:00 IST = 31 July 18:30 UTC
  perform cron.schedule('alumni-rollover', '30 18 31 7 *', 'select public.run_alumni_rollover()');

  perform cron.schedule('discover-events', '0 */6 * * *', $job$
    select net.http_post(
      url     := s.value,
      headers := jsonb_build_object('Content-Type', 'application/json',
                   'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
      body    := '{}'::jsonb)
    from public.app_settings s where s.key = 'discover_events_url'
  $job$);
end
$outer$;
