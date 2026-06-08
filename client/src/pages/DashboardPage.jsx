import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fetchDashboard } from "../services/api.js";

function StatCard({ title, value, hint }) {
  return (
    <div className="glass-card fade-up rounded-2xl p-6 transition duration-300 hover:-translate-y-1 hover:shadow-2xl">
      <p className="text-sm font-medium text-slate-400">{title}</p>
      <p className="mt-2 text-3xl font-bold text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-300">{hint}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await fetchDashboard();
        if (!cancelled) setStats(s);
      } catch {
        if (!cancelled) setError("Could not load dashboard");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  if (error || !stats) {
    return <p className="text-center text-slate-600">{error || "No data"}</p>;
  }

  const chartData = stats.chartData.map((row) => ({
    ...row,
    label: row.date.slice(5),
  }));

  return (
    <div className="fade-up">
      <h1 className="text-3xl font-extrabold text-white">Dashboard</h1>
      <p className="mt-1 text-sm text-slate-300">Your learning activity at a glance.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <StatCard title="Total chats" value={stats.totalChats} hint="Conversations you started" />
        <StatCard title="Words learned" value={stats.wordsLearned} hint="From Word of the Day" />
        <StatCard title="Daily streak" value={stats.dailyStreak} hint="UTC calendar days in a row" />
      </div>

      <div className="glass-card mt-8 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white">Messages (last 7 days)</h2>
        <p className="text-sm text-slate-300">How much you practiced recently.</p>
        <div className="mt-6 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#cbd5e1" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#cbd5e1" }} />
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid rgba(148,163,184,0.35)",
                  background: "rgba(15,23,42,0.9)",
                }}
                labelStyle={{ color: "#f8fafc" }}
                labelFormatter={(_label, payload) =>
                  payload?.[0]?.payload?.date ? String(payload[0].payload.date) : ""
                }
              />
              <Bar dataKey="messages" fill="#38bdf8" radius={[8, 8, 0, 0]} name="Messages" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
