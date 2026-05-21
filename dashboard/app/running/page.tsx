import { getRuns, getRunningWeekly, getVo2max } from "@/lib/queries";
import { MileageBar, Vo2Line } from "@/components/charts";

export const dynamic = "force-dynamic";

function fmtPace(durationS: number | null, distanceM: number | null): string {
  if (!durationS || !distanceM || distanceM < 100) return "–";
  const secPerKm = durationS / (distanceM / 1000);
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${s.toString().padStart(2, "0")}/km`;
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-sm text-neutral-500">{label}</div>
    </div>
  );
}

export default async function RunningPage() {
  const [runs, weekly, vo2] = await Promise.all([getRuns(), getRunningWeekly(), getVo2max()]);

  const totalKm = runs.reduce((s, r) => s + (r.distance_m ?? 0) / 1000, 0);
  const last4 = weekly.slice(-4).reduce((s, w) => s + Number(w.km), 0);
  const latestVo2 = vo2.length ? vo2[vo2.length - 1].value : null;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Laufen</h1>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card label="Läufe" value={String(runs.length)} />
        <Card label="km gesamt" value={totalKm.toFixed(0)} />
        <Card label="km letzte 4 Wochen" value={last4.toFixed(1)} />
        <Card label="VO₂ Max aktuell" value={latestVo2 ? Number(latestVo2).toFixed(1) : "–"} />
      </div>

      <MileageBar data={weekly} />
      <Vo2Line data={vo2} />

      <div className="rounded-xl border bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">Letzte Läufe</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-neutral-500">
                <th className="py-2 pr-4 font-medium">Datum</th>
                <th className="py-2 pr-4 font-medium text-right">km</th>
                <th className="py-2 pr-4 font-medium text-right">Zeit</th>
                <th className="py-2 pr-4 font-medium text-right">Pace</th>
                <th className="py-2 font-medium text-right">Ø Puls</th>
              </tr>
            </thead>
            <tbody>
              {runs.slice(0, 15).map((r, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="py-2 pr-4">{r.start_time.slice(0, 10)}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">
                    {r.distance_m ? (r.distance_m / 1000).toFixed(2) : "–"}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">
                    {r.duration_s ? `${Math.round(r.duration_s / 60)} min` : "–"}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">{fmtPace(r.duration_s, r.distance_m)}</td>
                  <td className="py-2 text-right tabular-nums text-neutral-500">
                    {r.avg_hr ? Math.round(r.avg_hr) : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
