// Hevy sync — pulls your Hevy workouts and stores them with full set/rep/weight detail.
//
// Runs as a Supabase Edge Function (Deno). It is called on a schedule (see
// supabase/migrations/0002_schedule_hevy_sync.sql) and can also be triggered by hand.
//
// What it does:
//   1. Pages through the Hevy API (newest first).
//   2. Upserts each workout. If a workout's "updated_at" hasn't changed since last time,
//      it skips re-importing that workout's exercises/sets (saves work).
//   3. For new or edited workouts, it rebuilds the exercises + sets fresh.
//   4. Writes a row to sync_log so you can see when it ran and how it went.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const HEVY_API_BASE = "https://api.hevyapp.com/v1";
const PAGE_SIZE = 10; // Hevy's max per page.

// Hevy's response shapes (only the fields we use).
interface HevySet {
  index?: number;
  type?: string;
  weight_kg?: number | null;
  reps?: number | null;
  distance_meters?: number | null;
  duration_seconds?: number | null;
  rpe?: number | null;
}
interface HevyExercise {
  index?: number;
  title?: string;
  notes?: string | null;
  exercise_template_id?: string | null;
  sets?: HevySet[];
}
interface HevyWorkout {
  id: string;
  title?: string;
  description?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  updated_at?: string | null;
  exercises?: HevyExercise[];
}

Deno.serve(async () => {
  const hevyKey = Deno.env.get("HEVY_API_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!hevyKey || !supabaseUrl || !serviceKey) {
    return json({ error: "Missing HEVY_API_KEY / SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY" }, 500);
  }

  const db = createClient(supabaseUrl, serviceKey);

  try {
    // Map of hevy_id -> updated_at we already have, so we can skip unchanged workouts.
    const { data: existing, error: exErr } = await db
      .from("hevy_workouts")
      .select("hevy_id, updated_at");
    if (exErr) throw exErr;
    const seen = new Map<string, string | null>(
      (existing ?? []).map((r) => [r.hevy_id as string, r.updated_at as string | null]),
    );

    let page = 1;
    let pageCount = 1;
    let written = 0;

    do {
      const res = await fetch(`${HEVY_API_BASE}/workouts?page=${page}&pageSize=${PAGE_SIZE}`, {
        headers: { "api-key": hevyKey, accept: "application/json" },
      });
      if (!res.ok) throw new Error(`Hevy API ${res.status}: ${await res.text()}`);

      const body = await res.json();
      pageCount = body.page_count ?? 1;
      const workouts: HevyWorkout[] = body.workouts ?? [];

      for (const w of workouts) {
        // Skip workouts we already have and that haven't changed.
        if (seen.has(w.id) && seen.get(w.id) === (w.updated_at ?? null)) continue;

        // Upsert the workout row and get its local id.
        const { data: wRow, error: wErr } = await db
          .from("hevy_workouts")
          .upsert(
            {
              hevy_id: w.id,
              title: w.title ?? null,
              description: w.description ?? null,
              start_time: w.start_time ?? null,
              end_time: w.end_time ?? null,
              updated_at: w.updated_at ?? null,
            },
            { onConflict: "hevy_id" },
          )
          .select("id")
          .single();
        if (wErr) throw wErr;
        const workoutId = wRow!.id as number;

        // Rebuild children fresh (cascade delete removes old sets too).
        const { error: delErr } = await db.from("hevy_exercises").delete().eq("workout_id", workoutId);
        if (delErr) throw delErr;

        for (const ex of w.exercises ?? []) {
          const { data: exRow, error: exInsErr } = await db
            .from("hevy_exercises")
            .insert({
              workout_id: workoutId,
              name: ex.title ?? "Unknown",
              exercise_template_id: ex.exercise_template_id ?? null,
              position: ex.index ?? null,
              notes: ex.notes ?? null,
            })
            .select("id")
            .single();
          if (exInsErr) throw exInsErr;
          const exerciseId = exRow!.id as number;

          const sets = (ex.sets ?? []).map((s) => ({
            exercise_id: exerciseId,
            set_index: s.index ?? null,
            type: s.type ?? null,
            weight_kg: s.weight_kg ?? null,
            reps: s.reps ?? null,
            distance_m: s.distance_meters ?? null,
            duration_s: s.duration_seconds ?? null,
            rpe: s.rpe ?? null,
          }));
          if (sets.length > 0) {
            const { error: setErr } = await db.from("hevy_sets").insert(sets);
            if (setErr) throw setErr;
          }
        }
        written++;
      }
      page++;
    } while (page <= pageCount);

    await db.from("sync_log").insert({ source: "hevy", status: "success", rows: written });
    return json({ ok: true, workouts_written: written });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("sync_log").insert({ source: "hevy", status: "error", error: message });
    return json({ ok: false, error: message }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
