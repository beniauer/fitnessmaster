"use client";

import { useState } from "react";
import {
  Line,
  LineChart,
  Bar,
  BarChart,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import type { ProgPoint, WeekVolume, WeekRun, Vo2 } from "@/lib/queries";

const card = "rounded-xl border bg-white p-4 shadow-sm";

// Strength: pick an exercise, see top weight per session over time.
export function ProgressionChart({ data, exercises }: { data: ProgPoint[]; exercises: string[] }) {
  const [exercise, setExercise] = useState(exercises[0] ?? "");
  const series = data
    .filter((d) => d.exercise === exercise)
    .map((d) => ({ day: d.day, weight: Number(d.top_weight), e1rm: Number(d.est_1rm) }));

  return (
    <div className={card}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">Progression</h2>
        <select
          value={exercise}
          onChange={(e) => setExercise(e.target.value)}
          className="max-w-[60%] rounded-md border px-2 py-1 text-sm"
        >
          {exercises.map((ex) => (
            <option key={ex} value={ex}>
              {ex}
            </option>
          ))}
        </select>
      </div>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={series} margin={{ top: 5, right: 10, bottom: 5, left: -10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
          <XAxis dataKey="day" tick={{ fontSize: 11 }} minTickGap={24} />
          <YAxis tick={{ fontSize: 11 }} unit=" kg" width={56} />
          <Tooltip />
          <Line type="monotone" dataKey="weight" name="Top-Gewicht" stroke="#2563eb" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="e1rm" name="gesch. 1RM" stroke="#9333ea" strokeWidth={1} dot={false} strokeDasharray="4 4" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VolumeBar({ data }: { data: WeekVolume[] }) {
  const series = data.map((d) => ({ week: d.week, volume: Number(d.volume_kg) }));
  return (
    <div className={card}>
      <h2 className="mb-3 font-semibold">Wöchentliches Volumen (kg)</h2>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={series} margin={{ top: 5, right: 10, bottom: 5, left: -10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
          <XAxis dataKey="week" tick={{ fontSize: 11 }} minTickGap={24} />
          <YAxis tick={{ fontSize: 11 }} width={56} />
          <Tooltip />
          <Bar dataKey="volume" name="Volumen" fill="#2563eb" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MileageBar({ data }: { data: WeekRun[] }) {
  const series = data.map((d) => ({ week: d.week, km: Number(d.km) }));
  return (
    <div className={card}>
      <h2 className="mb-3 font-semibold">Wochen-Kilometer</h2>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={series} margin={{ top: 5, right: 10, bottom: 5, left: -10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
          <XAxis dataKey="week" tick={{ fontSize: 11 }} minTickGap={24} />
          <YAxis tick={{ fontSize: 11 }} unit=" km" width={56} />
          <Tooltip />
          <Bar dataKey="km" name="km" fill="#16a34a" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Vo2Line({ data }: { data: Vo2[] }) {
  const series = data.map((d) => ({ day: d.recorded_at.slice(0, 10), vo2: Number(d.value) }));
  return (
    <div className={card}>
      <h2 className="mb-3 font-semibold">VO₂ Max Verlauf</h2>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={series} margin={{ top: 5, right: 10, bottom: 5, left: -10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
          <XAxis dataKey="day" tick={{ fontSize: 11 }} minTickGap={24} />
          <YAxis tick={{ fontSize: 11 }} domain={["dataMin - 2", "dataMax + 2"]} width={40} />
          <Tooltip />
          <Line type="monotone" dataKey="vo2" name="VO₂max" stroke="#16a34a" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
