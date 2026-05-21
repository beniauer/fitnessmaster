-- Schedule the Hevy sync to run every hour.
--
-- RUN THIS LAST — only after you have:
--   1. deployed the hevy-sync function, and
--   2. set the HEVY_API_KEY secret (see docs/SETUP.md).
--
-- It uses two Postgres extensions Supabase provides:
--   pg_cron — runs jobs on a schedule (like a kitchen timer for the database)
--   pg_net  — lets the database make web requests (here: "call my hevy-sync function")
--
-- BEFORE RUNNING: replace the two placeholders below:
--   <PROJECT_REF>        your project id, e.g. abcdwxyz (from your Supabase URL)
--   <SERVICE_ROLE_KEY>   Settings -> API -> service_role key

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Remove any previous version of this job so re-running is safe.
select cron.unschedule('hevy-hourly') where exists (select 1 from cron.job where jobname = 'hevy-hourly');

-- Every hour, on the hour, call the hevy-sync edge function.
select cron.schedule(
  'hevy-hourly',
  '0 * * * *',
  $$
  select net.http_post(
    url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/hevy-sync',
    headers := jsonb_build_object(
      'Authorization', 'Bearer <SERVICE_ROLE_KEY>',
      'Content-Type',  'application/json'
    ),
    body    := '{}'::jsonb
  );
  $$
);

-- To check it's scheduled:        select * from cron.job;
-- To see recent runs:             select * from cron.job_run_details order by start_time desc limit 10;
-- To run Hevy sync right now:      (just open the function URL or use the curl in docs/SETUP.md)
