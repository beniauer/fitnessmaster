import { getPRs, getProgression, getWeeklyVolume } from "@/lib/queries";
import { ProgressionChart, VolumeBar } from "@/components/charts";

// Always fetch fresh data from the database on each request.
export const dynamic = "force-dynamic";

export default async function StrengthPage() {
  const [prs, progression, volume] = await Promise.all([
    getPRs(),
    getProgression(),
    getWeeklyVolume(),
  ]);

  const exercises = Array.from(new Set(progression.map((p) => p.exercise))).sort();
  const totalSets = prs.reduce((s, p) => s + (p.sets ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <h1 className="text-2xl font-bold">Kraft</h1>
        <p className="text-sm text-neutral-500">
          {prs.length} Übungen · {totalSets} Sätze (aus Hevy)
        </p>
      </div>

      <ProgressionChart data={progression} exercises={exercises} />

      <VolumeBar data={volume} />

      <div className="rounded-xl border bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">Persönliche Rekorde (Top 15 nach gesch. 1RM)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-neutral-500">
                <th className="py-2 pr-4 font-medium">Übung</th>
                <th className="py-2 pr-4 font-medium text-right">Max kg</th>
                <th className="py-2 pr-4 font-medium text-right">gesch. 1RM</th>
                <th className="py-2 font-medium text-right">Sätze</th>
              </tr>
            </thead>
            <tbody>
              {prs.slice(0, 15).map((p) => (
                <tr key={p.exercise} className="border-b last:border-0">
                  <td className="py-2 pr-4">{p.exercise}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{p.max_weight ?? "–"}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{p.est_1rm ?? "–"}</td>
                  <td className="py-2 text-right tabular-nums text-neutral-500">{p.sets}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
