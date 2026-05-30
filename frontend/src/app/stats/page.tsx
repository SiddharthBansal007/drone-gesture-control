"use client";

import { useState, useEffect } from "react";
import { API_BASE } from "@/lib/config";

interface StatsData {
  model_exists: boolean;
  total_samples: number;
  gesture_counts: Record<string, number>;
  gestures: string[];
  confusion_matrix: number[][] | null;
  class_labels: string[] | null;
  test_accuracy: number | null;
  per_class_accuracy: Record<string, number> | null;
  avg_latency_ms: number | null;
}

export default function StatsPage() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  const fetchStats = () => {
    fetch(`${API_BASE}/api/stats`)
      .then((r) => r.json())
      .then((d) => { setStats(d); setError(null); })
      .catch(() => setError("Cannot connect to backend."));
  };

  useEffect(() => { fetchStats(); }, []);

  const runEval = async () => {
    setEvaluating(true);
    try {
      const res = await fetch(`${API_BASE}/api/evaluate`, { method: "POST" });
      const d = await res.json();
      if (d.error) setError(d.error); else fetchStats();
    } catch { setError("Evaluation failed."); }
    finally { setEvaluating(false); }
  };

  const cm = stats?.confusion_matrix;
  const labels = stats?.class_labels || [];

  return (
    <div className="space-y-5 max-w-[1200px]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Performance</h1>
          <p className="text-xs text-[var(--muted)] mt-0.5">Model accuracy, latency, and per-gesture metrics</p>
        </div>
        <button onClick={runEval} disabled={evaluating || !stats?.model_exists} className="btn-primary flex items-center gap-2">
          {evaluating && <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>}
          {evaluating ? "Evaluating..." : "Run Evaluation"}
        </button>
      </div>

      {error && <div className="card p-3 border-red-500/30 bg-red-500/5 text-red-400 text-xs">{error}</div>}

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="stat-card">
          <p className="stat-value text-[var(--accent)]">{stats?.test_accuracy != null ? `${(stats.test_accuracy * 100).toFixed(1)}%` : "—"}</p>
          <p className="stat-label">Accuracy</p>
        </div>
        <div className="stat-card">
          <p className="stat-value text-[var(--accent-green)]">{stats?.total_samples || 0}</p>
          <p className="stat-label">Samples</p>
        </div>
        <div className="stat-card">
          <p className="stat-value text-[var(--accent-orange)]">{Object.keys(stats?.gesture_counts || {}).length}</p>
          <p className="stat-label">Classes</p>
        </div>
        <div className="stat-card">
          <p className="stat-value text-purple-400">{stats?.avg_latency_ms != null ? `${stats.avg_latency_ms}ms` : "—"}</p>
          <p className="stat-label">Latency</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Confusion Matrix */}
        <div className="card">
          <div className="card-header"><span>Confusion Matrix</span></div>
          <div className="p-4">
            {cm && labels.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-[0.625rem]">
                  <thead>
                    <tr>
                      <th className="p-1 text-[var(--muted)] text-left font-normal">Actual\Pred</th>
                      {labels.map((l) => (
                        <th key={l} className="p-1 text-[var(--muted)] text-center font-normal">
                          <span className="inline-block max-w-[50px] truncate" title={l}>{l.replace(/_/g, " ").slice(0, 5)}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cm.map((row, i) => {
                      const rowMax = Math.max(...row, 1);
                      return (
                        <tr key={labels[i]}>
                          <td className="p-1 text-[var(--muted)] truncate max-w-[70px]" title={labels[i]}>{labels[i].replace(/_/g, " ").slice(0, 7)}</td>
                          {row.map((val, j) => {
                            const diag = i === j;
                            const intensity = val / rowMax;
                            return (
                              <td key={j} className="p-1 text-center font-mono" style={{
                                backgroundColor: diag ? `rgba(34,197,94,${intensity * 0.4})` : val > 0 ? `rgba(239,68,68,${intensity * 0.4})` : "transparent",
                                color: val > 0 ? "var(--foreground)" : "var(--muted)",
                              }}>{val}</td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-[var(--muted)] text-center py-8">Run evaluation to generate matrix.</p>
            )}
          </div>
        </div>

        {/* Per-class accuracy */}
        <div className="card">
          <div className="card-header"><span>Per-Gesture Accuracy</span></div>
          <div className="p-4">
            {stats?.per_class_accuracy ? (
              <div className="space-y-3">
                {Object.entries(stats.per_class_accuracy).map(([g, acc]) => (
                  <div key={g}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-[var(--muted-foreground)]">{g.replace(/_/g, " ")}</span>
                      <span className="font-mono font-bold">{(acc * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--surface)] overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${acc >= 0.9 ? "bg-emerald-500" : acc >= 0.7 ? "bg-orange-500" : "bg-red-500"}`}
                        style={{ width: `${acc * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--muted)] text-center py-8">Run evaluation to see accuracy.</p>
            )}
          </div>
        </div>
      </div>

      {/* Distribution */}
      <div className="card">
        <div className="card-header"><span>Sample Distribution</span></div>
        <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(stats?.gestures || []).map((g) => (
            <div key={g} className="bg-[var(--surface)] rounded-lg p-3 text-center">
              <p className="text-lg font-bold">{stats?.gesture_counts?.[g] || 0}</p>
              <p className="text-[0.625rem] text-[var(--muted)] mt-0.5">{g.replace(/_/g, " ")}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
