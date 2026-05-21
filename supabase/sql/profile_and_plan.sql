-- Athlete profile (single row, id=1) + running training plan.
-- Editable via the Supabase Claude connector (it can INSERT/UPDATE). The local
-- read-only Postgres MCP can only read these.
-- Already applied to the live DB; kept here for reproducibility.

create table if not exists athlete_profile (
  id               smallint primary key default 1 check (id = 1),
  name             text,
  birthdate        date,
  height_cm        numeric,
  sex              text,
  goals            text,
  experience_level text,
  weekly_sessions  int,
  injuries         text,
  notes            text,
  extra            jsonb default '{}',
  updated_at       timestamptz default now()
);
insert into athlete_profile (id) values (1) on conflict (id) do nothing;

create table if not exists running_plan (
  id         bigint generated always as identity primary key,
  name       text not null,
  goal       text,             -- e.g. "Sub-40 10k"
  race_date  date,
  notes      text,
  active     boolean default true,
  created_at timestamptz default now()
);

-- Planned sessions (target). Compare against activities (actual) via planned_date.
create table if not exists running_plan_sessions (
  id                  bigint generated always as identity primary key,
  plan_id             bigint references running_plan(id) on delete cascade,
  planned_date        date,
  week                int,
  day                 text,
  session_type        text,    -- easy | tempo | interval | long | recovery | race | rest
  target_km           numeric,
  target_pace         text,    -- e.g. "5:30/km"
  target_duration_min numeric,
  notes               text,
  status              text default 'planned',  -- planned | done | skipped
  created_at          timestamptz default now()
);
create index if not exists idx_rps_plan on running_plan_sessions(plan_id);
create index if not exists idx_rps_date on running_plan_sessions(planned_date);

alter table athlete_profile       enable row level security;
alter table running_plan          enable row level security;
alter table running_plan_sessions enable row level security;
