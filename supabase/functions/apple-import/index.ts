// Apple import — receives Apple Health data that the "Health Auto Export" iOS app
// posts on a schedule, and stores it.
//
// Runs as a Supabase Edge Function (Deno). In the Health Auto Export app you create a
// "REST API" automation pointing at this function's URL, with a header:
//     x-import-secret: <the same value as APPLE_IMPORT_SECRET>
//
// Payload shape (Health Auto Export):
//   { "data": { "metrics": [...], "workouts": [...] } }
//   - metrics:  { name, units, data: [ {date, qty}  OR  {date, Min, Avg, Max} ... ] }
//   - workouts: { id, name, start, end, duration, distance{qty,units}, totalEnergy{qty},
//                 activeEnergyBurned{qty}, avgHeartRate{qty}, maxHeartRate{qty}, ... }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const secret = Deno.env.get("APPLE_IMPORT_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !supabaseUrl || !serviceKey) {
    return json({ error: "Server missing APPLE_IMPORT_SECRET / SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY" }, 500);
  }

  // Reject anyone who doesn't know the secret.
  if (req.headers.get("x-import-secret") !== secret) {
    return json({ error: "Unauthorized" }, 401);
  }

  const db = createClient(supabaseUrl, serviceKey);

  try {
    const body = await req.json();
    const data = body?.data ?? {};
    const metrics = Array.isArray(data.metrics) ? data.metrics : [];
    const workouts = Array.isArray(data.workouts) ? data.workouts : [];

    let rows = 0;

    // ---- Metrics (steps, heart rate, sleep, weight, ...) ----
    const metricRows: Record<string, unknown>[] = [];
    for (const m of metrics) {
      const unit = m.units ?? null;
      for (const point of m.data ?? []) {
        const recordedAt = parseHaeDate(point.date);
        if (!recordedAt) continue;
        // value = qty for simple metrics, or Avg for min/avg/max metrics like heart rate.
        const value = numeric(point.qty) ?? numeric(point.Avg) ?? numeric(point.systolic) ?? null;
        metricRows.push({
          metric: m.name,
          unit,
          recorded_at: recordedAt,
          value,
          raw: point,
        });
      }
    }
    if (metricRows.length > 0) {
      // Don't insert the same reading twice.
      const { error } = await db
        .from("health_metrics")
        .upsert(metricRows, { onConflict: "metric,recorded_at,source", ignoreDuplicates: true });
      if (error) throw error;
      rows += metricRows.length;
    }

    // ---- Workouts / runs ----
    // Skip strength-training workouts: those come from Hevy in full detail, so we
    // don't want duplicates from Apple Health here.
    const STRENGTH_TYPES = new Set([
      "traditional strength training",
      "functional strength training",
      "strength training",
      "core training",
    ]);
    const runWorkouts = workouts.filter(
      (w: Record<string, any>) => !STRENGTH_TYPES.has(String(w.name ?? "").toLowerCase().trim()),
    );
    const activityRows = runWorkouts.map((w: Record<string, any>) => ({
      external_id: w.id ?? `${w.name}-${w.start}`,
      type: w.name ?? null,
      start_time: parseHaeDate(w.start),
      end_time: parseHaeDate(w.end),
      duration_s: numeric(w.duration),
      distance_m: toMeters(w.distance),
      energy_kcal: toKcal(w.totalEnergy) ?? toKcal(w.activeEnergyBurned),
      avg_hr: numeric(w.avgHeartRate?.qty),
      max_hr: numeric(w.maxHeartRate?.qty),
      raw: w,
    }));
    if (activityRows.length > 0) {
      const { error } = await db
        .from("activities")
        .upsert(activityRows, { onConflict: "external_id" });
      if (error) throw error;
      rows += activityRows.length;
    }

    await db.from("sync_log").insert({ source: "apple", status: "success", rows });
    return json({ ok: true, metrics: metricRows.length, workouts: activityRows.length });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("sync_log").insert({ source: "apple", status: "error", error: message });
    return json({ ok: false, error: message }, 500);
  }
});

// Health Auto Export dates look like "2026-05-21 07:30:00 +0200". Convert to ISO
// ("2026-05-21T07:30:00+02:00") which the database understands. Falls back to the raw
// string if the shape is unexpected.
function parseHaeDate(d: unknown): string | null {
  if (typeof d !== "string") return null;
  const m = d.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})\s*([+-]\d{2}):?(\d{2})?$/);
  if (m) {
    const [, date, time, tzH, tzM = "00"] = m;
    const iso = `${date}T${time}${tzH}:${tzM}`;
    const dt = new Date(iso);
    return isNaN(dt.getTime()) ? null : dt.toISOString();
  }
  const dt = new Date(d);
  return isNaN(dt.getTime()) ? null : dt.toISOString();
}

function numeric(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return isNaN(n) ? null : n;
}

// Distance comes as { qty, units } where units is mi / km / m. Store meters.
function toMeters(distance: unknown): number | null {
  if (!distance || typeof distance !== "object") return null;
  const d = distance as { qty?: unknown; units?: unknown };
  const qty = numeric(d.qty);
  if (qty === null) return null;
  const units = String(d.units ?? "").toLowerCase();
  if (units.startsWith("mi")) return qty * 1609.344;
  if (units.startsWith("km")) return qty * 1000;
  return qty; // already meters (or unknown — assume meters)
}

// Energy comes as { qty, units } where units is often "kJ" (kilojoules), sometimes
// "kcal"/"Cal". Store kcal. 1 kcal = 4.184 kJ.
function toKcal(energy: unknown): number | null {
  if (!energy || typeof energy !== "object") return null;
  const e = energy as { qty?: unknown; units?: unknown };
  const qty = numeric(e.qty);
  if (qty === null) return null;
  const units = String(e.units ?? "").toLowerCase();
  if (units.startsWith("kj")) return qty / 4.184;
  return qty; // already kcal/Cal (or unknown — assume kcal)
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
