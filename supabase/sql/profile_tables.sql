-- Profile extension + structured profile tables (schema only; personal data lives in DB).
-- athlete_profile base table is in profile_and_plan.sql; these are the additions.

alter table athlete_profile add column if not exists base text;
alter table athlete_profile add column if not exists coaching_tone text;
alter table athlete_profile add column if not exists hrmax int;
alter table athlete_profile add column if not exists vdot numeric;
alter table athlete_profile add column if not exists lt_hr int;
alter table athlete_profile add column if not exists bmr_kcal int;
alter table athlete_profile add column if not exists typical_cadence text;
alter table athlete_profile add column if not exists hr_zones jsonb;
alter table athlete_profile add column if not exists weight_kg numeric;
alter table athlete_profile add column if not exists target_weight_kg numeric;
alter table athlete_profile drop column if exists injuries;  -- moved to injuries table

-- InBody / body composition scans (time series)
create table if not exists body_composition (
  id bigint generated always as identity primary key,
  scan_date date not null unique,
  weight_kg numeric, skeletal_muscle_kg numeric, body_fat_pct numeric, body_fat_mass_kg numeric,
  ezw_gkw numeric, inbody_score int, bmr_kcal int, visceral_fat_cm2 numeric,
  phase_angle numeric, smi numeric, fat_free_mass_kg numeric, bmi numeric,
  source text, raw jsonb
);

-- Personal records (list)
create table if not exists personal_records (
  id bigint generated always as identity primary key,
  distance text not null, time_str text, time_seconds int, pace text,
  achieved_on date, context text, is_race boolean default false
);

-- Injuries (list with status/triggers/protocol)
create table if not exists injuries (
  id bigint generated always as identity primary key,
  name text not null, area text, status text,   -- active | monitoring | latent | cleared | resolved
  last_flare date, triggers text, protocol text, hard_rule text, notes text, updated_at timestamptz default now()
);

-- Narrative coaching knowledge (markdown docs, AI reads as context)
create table if not exists documents (
  slug text primary key, title text, content_md text, updated_at timestamptz default now()
);

alter table body_composition enable row level security;
alter table personal_records enable row level security;
alter table injuries enable row level security;
alter table documents enable row level security;
