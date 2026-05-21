-- Fitnessmaster initial schema.
-- Run this once against your Supabase project (see docs/SETUP.md).
--
-- Design: Hevy strength data is hierarchical (workout -> exercises -> sets), so it
-- gets three linked tables. Apple data is either a workout/run (activities) or a
-- time-stamped measurement (health_metrics). Every ingest also writes a sync_log row.

-- ---------------------------------------------------------------------------
-- Hevy: strength training, full detail
-- ---------------------------------------------------------------------------

create table if not exists hevy_workouts (
  id          bigint generated always as identity primary key,
  hevy_id     text unique not null,          -- Hevy's own workout id (used to avoid duplicates)
  title       text,
  description text,
  start_time  timestamptz,
  end_time    timestamptz,
  updated_at  timestamptz,                    -- Hevy's last-updated; lets us skip unchanged workouts
  created_at  timestamptz default now()       -- when this row was inserted here
);

create table if not exists hevy_exercises (
  id                   bigint generated always as identity primary key,
  workout_id           bigint not null references hevy_workouts(id) on delete cascade,
  name                 text not null,         -- e.g. "Bench Press (Barbell)"
  exercise_template_id text,                  -- Hevy's id for the exercise type (groups it across workouts)
  position             int,                   -- order within the workout
  notes                text
);

create table if not exists hevy_sets (
  id          bigint generated always as identity primary key,
  exercise_id bigint not null references hevy_exercises(id) on delete cascade,
  set_index   int,                            -- order within the exercise
  type        text,                           -- normal | warmup | dropset | failure
  weight_kg   numeric,
  reps        int,
  distance_m  numeric,                         -- for cardio-style sets, usually null for lifting
  duration_s  int,
  rpe         numeric                          -- rate of perceived exertion (effort), if logged
);

create index if not exists idx_hevy_exercises_workout on hevy_exercises(workout_id);
create index if not exists idx_hevy_sets_exercise      on hevy_sets(exercise_id);
create index if not exists idx_hevy_exercises_template on hevy_exercises(exercise_template_id);
create index if not exists idx_hevy_workouts_start     on hevy_workouts(start_time);

-- ---------------------------------------------------------------------------
-- Apple Health: workouts/runs and timeseries metrics (via Health Auto Export)
-- ---------------------------------------------------------------------------

create table if not exists activities (
  id          bigint generated always as identity primary key,
  source      text default 'apple_health',
  external_id text unique,                     -- Health Auto Export workout id (avoids duplicates)
  type        text,                            -- "Running", "Cycling", "Walking", ...
  start_time  timestamptz,
  end_time    timestamptz,
  duration_s  numeric,
  distance_m  numeric,                          -- always stored in meters (converted on import)
  energy_kcal numeric,
  avg_hr      numeric,
  max_hr      numeric,
  raw         jsonb,                            -- the original payload, so nothing is ever lost
  created_at  timestamptz default now()
);

create table if not exists health_metrics (
  id          bigint generated always as identity primary key,
  source      text default 'apple_health',
  metric      text not null,                    -- "step_count", "heart_rate", "resting_heart_rate", "sleep_analysis", ...
  recorded_at timestamptz not null,
  value       numeric,
  unit        text,
  raw         jsonb,                            -- original data point (e.g. min/avg/max for heart rate)
  created_at  timestamptz default now(),
  unique (metric, recorded_at, source)          -- same reading won't be inserted twice
);

create index if not exists idx_activities_start      on activities(start_time);
create index if not exists idx_health_metrics_lookup on health_metrics(metric, recorded_at);

-- ---------------------------------------------------------------------------
-- Sync log: one row per sync run, for debugging "did it run / did it work?"
-- ---------------------------------------------------------------------------

create table if not exists sync_log (
  id      bigint generated always as identity primary key,
  source  text,                                 -- "hevy" | "apple"
  ran_at  timestamptz default now(),
  status  text,                                 -- "success" | "error"
  rows    int,                                  -- how many records were written
  error   text
);

-- ---------------------------------------------------------------------------
-- Security: lock the tables down. The sync functions use the service-role key,
-- which bypasses these rules. With Row Level Security on and no public policies,
-- nobody can read your data through Supabase's public API. (Personal + private.)
-- ---------------------------------------------------------------------------

alter table hevy_workouts  enable row level security;
alter table hevy_exercises enable row level security;
alter table hevy_sets      enable row level security;
alter table activities     enable row level security;
alter table health_metrics enable row level security;
alter table sync_log       enable row level security;
