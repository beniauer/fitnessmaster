-- Daily rollup: keeps the free-tier database small.
-- 1) "additive" metrics (steps/distance/energy): the phone sends them at fine resolution;
--    collapse rows older than 2 days into one daily total.
-- 2) "continuous" metrics (heart rate / respiratory / SpO2): kept fine for the last 60 days
--    (good for recent detail), then downsampled to hourly averages so they don't grow forever.
-- HRV, resting HR, VO2 max, sleep, running dynamics are low-volume and left untouched.
--
-- Already applied to the live DB and scheduled (cron job "rollup-daily", 03:30 daily).

create or replace function rollup_daily_metrics() returns void language plpgsql as $$
declare
  additive   text[] := array['step_count','walking_running_distance','active_energy','basal_energy_burned','flights_climbed','apple_exercise_time'];
  continuous text[] := array['heart_rate','respiratory_rate','blood_oxygen_saturation'];
begin
  -- additive: minute data (>2 days) -> daily sum
  insert into health_metrics (source, metric, recorded_at, value, unit)
  select source, metric, date_trunc('day', recorded_at), sum(value), max(unit)
  from health_metrics
  where metric = any(additive)
    and recorded_at < now() - interval '2 days'
    and recorded_at <> date_trunc('day', recorded_at)
  group by source, metric, date_trunc('day', recorded_at)
  on conflict (metric, recorded_at, source) do update set value = health_metrics.value + excluded.value;
  delete from health_metrics
  where metric = any(additive) and recorded_at < now() - interval '2 days'
    and recorded_at <> date_trunc('day', recorded_at);

  -- continuous: fine for 60 days, older -> hourly average
  insert into health_metrics (source, metric, recorded_at, value, unit)
  select source, metric, date_trunc('hour', recorded_at), round(avg(value),2), max(unit)
  from health_metrics
  where metric = any(continuous)
    and recorded_at < now() - interval '60 days'
    and recorded_at <> date_trunc('hour', recorded_at)
  group by source, metric, date_trunc('hour', recorded_at)
  on conflict (metric, recorded_at, source) do update set value = excluded.value;
  delete from health_metrics
  where metric = any(continuous) and recorded_at < now() - interval '60 days'
    and recorded_at <> date_trunc('hour', recorded_at);
end$$;

-- schedule daily at 03:30
select cron.unschedule('rollup-daily') where exists (select 1 from cron.job where jobname='rollup-daily');
select cron.schedule('rollup-daily','30 3 * * *', $job$ select rollup_daily_metrics(); $job$);
