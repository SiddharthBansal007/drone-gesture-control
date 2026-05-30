"use client";

import { useState, useEffect } from "react";
import { API_BASE } from "@/lib/config";

interface ModelStatus {
  model_exists: boolean;
  total_samples: number;
  gesture_counts: Record<string, number>;
  gestures: string[];
}

interface TrainResult {
  success?: boolean;
  error?: string;
  test_accuracy?: number;
  test_loss?: number;
  epochs_run?: number;
  classes?: string[];
  train_samples?: number;
  test_samples?: number;
}

export default function TrainPage() {
  const [status, setStatus] = useState<ModelStatus | null>(null);
  const [training, setTraining] = useState(false);
  const [trainResult, setTrainResult] = useState<TrainResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = () => {
    fetch(`${API_BASE}/api/model/status`)
      .then((r) => r.json())
      .then((d) => { setStatus(d); setError(null); })
      .catch(() => setError("Cannot connect to backend."));
  };

  useEffect(() => { fetchStatus(); }, []);

  const startTraining = async () => {
    setTraining(true);
    setTrainResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/train`, { method: "POST" });
      const data = await res.json();
      setTrainResult(data);
      fetchStatus();
    } catch {
      setTrainResult({ error: "Training request failed." });
    } finally {
      setTraining(false);
    }
  };

  const total = status?.total_samples || 0;
  const classes = Object.keys(status?.gesture_counts || {}).length;
  const maxCount = Math.max(...Object.values(status?.gesture_counts || { _: 1 }), 1);

  return (
    <div className="space-y-5 max-w-[1000px]">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Train Model</h1>
        <p className="text-xs text-[var(--muted)] mt-0.5">Train the MLP gesture classifier on collected data</p>
      </div>

      {error && <div className="card p-3 border-red-500/30 bg-red-500/5 text-red-400 text-xs">{error}</div>}

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="stat-card">
          <p className="stat-value text-[var(--accent)]">{total}</p>
          <p className="stat-label">Samples</p>
        </div>
        <div className="stat-card">
          <p className="stat-value text-[var(--accent-green)]">{classes}</p>
          <p className="stat-label">Classes</p>
        </div>
        <div className="stat-card">
          <p className="stat-value" style={{ color: status?.model_exists ? "var(--accent-green)" : "var(--muted)" }}>
            {status?.model_exists ? "Ready" : "None"}
          </p>
          <p className="stat-label">Model</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Data breakdown */}
        <div className="card">
          <div className="card-header">
            <span>Dataset</span>
            <button onClick={fetchStatus} className="btn-ghost text-[0.625rem] py-1 px-2">Refresh</button>
          </div>
          <div className="p-4 space-y-2.5">
            {(status?.gestures || []).map((g) => {
              const count = status?.gesture_counts?.[g] || 0;
              return (
                <div key={g}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[var(--muted-foreground)]">{g.replace(/_/g, " ")}</span>
                    <span className="font-mono text-[0.6875rem]">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--surface)] overflow-hidden">
                    <div className="h-full bg-[var(--accent)] rounded-full transition-all" style={{ width: `${(count / maxCount) * 100}%` }} />
                  </div>
                </div>
              );
            })}
            {(status?.gestures || []).length === 0 && (
              <p className="text-xs text-[var(--muted)] text-center py-4">No data collected yet.</p>
            )}
          </div>
        </div>

        {/* Training */}
        <div className="space-y-5">
          <div className="card p-4">
            <p className="text-xs font-semibold mb-3">Architecture</p>
            <div className="bg-[var(--surface)] rounded-lg p-3 text-[0.6875rem] font-mono text-[var(--muted-foreground)] space-y-0.5 leading-relaxed">
              <p>Input(63) → Dense(128, relu) → Dropout(0.3)</p>
              <p>→ Dense(64, relu) → Dropout(0.3)</p>
              <p>→ Dense(8, softmax)</p>
              <p className="pt-1 border-t border-[var(--card-border)] mt-1">Adam lr=0.001 | Early stop patience=10</p>
            </div>
          </div>

          <div className="card p-4">
            {total < 50 && (
              <div className="mb-3 p-2.5 rounded-lg bg-orange-500/5 border border-orange-500/20 text-orange-400 text-[0.6875rem]">
                Need 50+ samples to train. Currently: {total}
              </div>
            )}

            <button
              onClick={startTraining}
              disabled={training || total < 50}
              className="btn-primary w-full py-2.5 flex items-center justify-center gap-2"
            >
              {training ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Training...
                </>
              ) : "Start Training"}
            </button>

            {trainResult && (
              <div className={`mt-4 rounded-lg p-4 ${trainResult.success ? "bg-emerald-500/5 border border-emerald-500/20" : "bg-red-500/5 border border-red-500/20"}`}>
                {trainResult.error ? (
                  <p className="text-red-400 text-xs">{trainResult.error}</p>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-medium mb-3">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                      Training Complete
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="stat-card py-3">
                        <p className="stat-value text-lg text-emerald-400">{((trainResult.test_accuracy || 0) * 100).toFixed(1)}%</p>
                        <p className="stat-label">Accuracy</p>
                      </div>
                      <div className="stat-card py-3">
                        <p className="stat-value text-lg text-blue-400">{trainResult.epochs_run}</p>
                        <p className="stat-label">Epochs</p>
                      </div>
                    </div>
                    <div className="mt-3 text-[0.625rem] text-[var(--muted)] space-y-0.5">
                      <p>Loss: {trainResult.test_loss?.toFixed(4)} | Train: {trainResult.train_samples} | Test: {trainResult.test_samples}</p>
                      <p>Classes: {trainResult.classes?.join(", ")}</p>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
