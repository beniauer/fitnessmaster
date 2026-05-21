import { supabase } from "./supabase";

export type PR = { exercise: string; sets: number; max_weight: number; est_1rm: number };
export type ProgPoint = { exercise: string; day: string; top_weight: number; est_1rm: number };
export type WeekVolume = { week: string; volume_kg: number };
export type Run = {
  type: string;
  start_time: string;
  duration_s: number | null;
  distance_m: number | null;
  energy_kcal: number | null;
  avg_hr: number | null;
  max_hr: number | null;
};
export type WeekRun = { week: string; km: number; runs: number; minutes: number };
export type Vo2 = { recorded_at: string; value: number };

export async function getPRs(): Promise<PR[]> {
  const { data } = await supabase.from("strength_prs").select("*").order("est_1rm", { ascending: false });
  return data ?? [];
}

export async function getProgression(): Promise<ProgPoint[]> {
  const { data } = await supabase.from("strength_progression").select("*").order("day");
  return data ?? [];
}

export async function getWeeklyVolume(): Promise<WeekVolume[]> {
  const { data } = await supabase.from("strength_weekly_volume").select("*").order("week");
  return data ?? [];
}

export async function getRuns(): Promise<Run[]> {
  const { data } = await supabase
    .from("activities")
    .select("type,start_time,duration_s,distance_m,energy_kcal,avg_hr,max_hr")
    .ilike("type", "%run%")
    .order("start_time", { ascending: false })
    .limit(200);
  return data ?? [];
}

export async function getRunningWeekly(): Promise<WeekRun[]> {
  const { data } = await supabase.from("running_weekly").select("*").order("week");
  return data ?? [];
}

export async function getVo2max(): Promise<Vo2[]> {
  const { data } = await supabase
    .from("health_metrics")
    .select("recorded_at,value")
    .eq("metric", "vo2_max")
    .order("recorded_at");
  return data ?? [];
}
