# Fitnessmaster

A self-hosted, AI-queryable training database that unifies **strength** and **endurance** data into one place — and a coach that can read and write it from anywhere (phone included).

It pulls **Hevy** strength workouts in full detail (every exercise, set, rep, weight, RPE) straight from the Hevy API, and **Apple Watch** running + health metrics (heart rate, sleep, VO₂max, running dynamics) via the Health Auto Export app — then stores both in a single [Supabase](https://supabase.com) Postgres database that updates automatically, stays inside the free tier, drives a dashboard, and is reachable by AI (Claude) via MCP.

## Why

The two halves of training live in walled gardens:

- **Hevy** has the full set/rep/weight detail, but only in its own app.
- **Apple HealthKit** has no cloud API — the data never leaves the iPhone unless something pushes it out.

Existing aggregators model cardio but throw away strength detail (no columns for exercise/set/rep/weight). Fitnessmaster keeps *both* at full fidelity and makes the combined picture queryable: *"bench-press progression next to weekly running volume and VO₂max trend."*

## Architecture

```
Hevy API (Pro key) ──hourly pull (Edge Function + pg_cron)──┐
                                                            ├─→ Supabase Postgres ──┬─→ Dashboard (Next.js)
iPhone: Apple Watch + Hevy                                  │     (unified schema)  ├─→ AI: Claude (MCP / connector)
   └─ Health Auto Export ──scheduled POST (Edge Function)───┘                       └─→ daily rollup keeps it small
```

- **Ingestion** — two Deno/TypeScript Supabase Edge Functions: `hevy-sync` (scheduled pull) and `apple-import` (webhook the phone posts to, secret-header auth, strength workouts filtered out to avoid Hevy duplicates).
- **Storage** — normalized tables for Hevy (`hevy_workouts/exercises/sets`), Apple (`activities`, `health_metrics`), plus athlete profile, body composition, PRs, injuries, a running training plan, and markdown coaching docs.
- **Cost control** — a daily `pg_cron` rollup collapses high-frequency metrics (steps/distance/energy → daily; heart rate older than 60 days → hourly) so a multi-year history stays under Supabase's 500 MB free tier.
- **AI access** — a `coach_context` view returns the full coaching picture in one ~1k-token query; aggregate views (`strength_prs`, `plan_vs_actual`, …) keep prompts cheap. Reachable from Claude Code (local Postgres MCP) and from web/iPhone (Supabase Claude connector).

## Tech stack

Supabase (Postgres, Edge Functions, pg_cron, Vault) · Deno / TypeScript · Next.js 16 (App Router) · Recharts · Hevy API · Health Auto Export · Model Context Protocol.

## Repo layout

```
supabase/
  migrations/        initial schema
  functions/
    hevy-sync/       pull Hevy workouts on a schedule
    apple-import/    receive Apple Health from Health Auto Export
  sql/               rollup, profile/plan tables, dashboard views
dashboard/           Next.js dashboard (strength progression, PRs, running overview)
docs/SETUP.md        step-by-step setup
```

## Setup

See [docs/SETUP.md](docs/SETUP.md). In short: create a Supabase project, deploy the two functions, set the Hevy + import secrets, point the Health Auto Export app at the `apple-import` URL, and run the dashboard with `npm run dev`.

## Status

Personal project, in active use. Built as an exercise in turning fragmented fitness data into one clean, queryable, AI-friendly system.

## License

MIT — see [LICENSE](LICENSE).
