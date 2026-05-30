"use client";

import { useState, useEffect } from "react";
import { API_BASE } from "@/lib/config";

const GESTURES = [
  { key: "open_palm", icon: "🖐️", label: "Open Palm" },
  { key: "fist", icon: "✊", label: "Fist" },
  { key: "index_up", icon: "☝️", label: "Index Up" },
  { key: "index_down", icon: "👇", label: "Index Down" },
  { key: "two_fingers_left", icon: "👈", label: "Two Fingers Left" },
  { key: "two_fingers_right", icon: "👉", label: "Two Fingers Right" },
  { key: "victory", icon: "✌️", label: "Victory" },
  { key: "thumbs_up", icon: "👍", label: "Thumbs Up" },
];

const COMMANDS = [
  "HOVER / STAY", "LAND", "ASCEND", "DESCEND", "MOVE LEFT", "MOVE RIGHT",
  "MOVE FORWARD", "MOVE BACKWARD", "TAKEOFF", "ROTATE LEFT", "ROTATE RIGHT", "NONE",
];

const DEFAULTS: Record<string, string> = {
  open_palm: "HOVER / STAY", fist: "LAND", index_up: "ASCEND", index_down: "DESCEND",
  two_fingers_left: "MOVE LEFT", two_fingers_right: "MOVE RIGHT", victory: "MOVE FORWARD", thumbs_up: "TAKEOFF",
};

export default function MappingPage() {
  const [mapping, setMapping] = useState<Record<string, string>>(DEFAULTS);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/mapping`).then((r) => r.json()).then((d) => { if (d.mapping) setMapping(d.mapping); }).catch(() => {});
  }, []);

  const save = async () => {
    try {
      await fetch(`${API_BASE}/api/mapping`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mapping }) });
      setToast("Mapping saved");
      setTimeout(() => setToast(null), 3000);
    } catch { /* ignore */ }
  };

  return (
    <div className="space-y-5 max-w-[800px]">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Gesture Mapping</h1>
        <p className="text-xs text-[var(--muted)] mt-0.5">Assign drone commands to each gesture</p>
      </div>

      {toast && <div className="card p-3 border-emerald-500/30 bg-emerald-500/5 text-emerald-400 text-xs">{toast}</div>}

      <div className="card overflow-hidden">
        <div className="card-header">
          <span>Configuration</span>
          <span className="text-[0.625rem] text-[var(--muted)]">{COMMANDS.length} commands available</span>
        </div>
        <div className="divide-y divide-[var(--card-border)]">
          {GESTURES.map((g) => (
            <div key={g.key} className="flex items-center justify-between px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{g.icon}</span>
                <div>
                  <p className="text-sm font-medium">{g.label}</p>
                  <p className="text-[0.625rem] text-[var(--muted)]">{g.key}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
                <select
                  value={mapping[g.key] || ""}
                  onChange={(e) => setMapping((p) => ({ ...p, [g.key]: e.target.value }))}
                  className="input text-xs py-1.5 min-w-[160px]"
                >
                  {COMMANDS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
          ))}
        </div>
        <div className="px-4 py-3 border-t flex items-center justify-between">
          <button onClick={() => setMapping(DEFAULTS)} className="btn-ghost text-xs">Reset Defaults</button>
          <button onClick={save} className="btn-primary text-xs">Save Mapping</button>
        </div>
      </div>

      <div className="card p-4">
        <p className="text-xs font-semibold mb-1.5">Notes</p>
        <ul className="text-[0.6875rem] text-[var(--muted)] space-y-1 list-disc list-inside">
          <li>Changes apply on the Dashboard after saving</li>
          <li>Set a gesture to <span className="text-[var(--foreground)]">NONE</span> to disable it</li>
          <li>Commands require 1.5s hold to confirm</li>
        </ul>
      </div>
    </div>
  );
}
