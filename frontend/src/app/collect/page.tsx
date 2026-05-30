"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useWebcam } from "@/hooks/useWebcam";
import { useWebSocket } from "@/hooks/useWebSocket";
import { API_BASE } from "@/lib/config";
import HandCanvas from "@/components/HandCanvas";

const GESTURES = [
  { key: "open_palm", label: "Open Palm", icon: "🖐️" },
  { key: "fist", label: "Fist", icon: "✊" },
  { key: "index_up", label: "Index Up", icon: "☝️" },
  { key: "index_down", label: "Index Down", icon: "👇" },
  { key: "two_fingers_left", label: "Two Fingers Left", icon: "👈" },
  { key: "two_fingers_right", label: "Two Fingers Right", icon: "👉" },
  { key: "victory", label: "Victory", icon: "✌️" },
  { key: "thumbs_up", label: "Thumbs Up", icon: "👍" },
];

interface CollectResult {
  type: string;
  hand_detected?: boolean;
  recording?: boolean;
  gesture?: string;
  frame_count?: number;
  total?: number;
  total_collected?: number;
  samples_saved?: number;
  landmarks?: { x: number; y: number; z: number }[] | null;
}

export default function CollectPage() {
  const { videoRef, canvasRef, isActive, error: camError, start, stop, captureFrame } = useWebcam();

  const [profile, setProfile] = useState("default");
  const [profiles, setProfiles] = useState<string[]>(["default"]);
  const [newProfile, setNewProfile] = useState("");

  const { connected, connect, disconnect, send } = useWebSocket(`/ws/collect?profile=${profile}`);

  const [result, setResult] = useState<CollectResult | null>(null);
  const [recording, setRecording] = useState(false);
  const [currentGesture, setCurrentGesture] = useState<string | null>(null);
  const [frameCount, setFrameCount] = useState(0);
  const [totalCollected, setTotalCollected] = useState(0);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "info" } | null>(null);
  const [active, setActive] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/profiles`).then((r) => r.json()).then((d) => setProfiles(d.profiles || ["default"])).catch(() => {});
  }, []);

  const showToast = (msg: string, type: "success" | "info" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const addProfile = () => {
    const name = newProfile.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
    if (name && !profiles.includes(name)) {
      setProfiles((p) => [...p, name]);
      setProfile(name);
      setNewProfile("");
    }
  };

  const onMessage = useCallback((data: unknown) => {
    const msg = data as CollectResult;
    setResult(msg);
    if (msg.type === "frame_result") {
      if (msg.recording !== undefined) setRecording(msg.recording);
      if (msg.gesture !== undefined) setCurrentGesture(msg.gesture);
      if (msg.frame_count !== undefined) setFrameCount(msg.frame_count);
      if (msg.total_collected !== undefined) setTotalCollected(msg.total_collected);
    }
    if (msg.type === "status") {
      if (msg.recording !== undefined) setRecording(msg.recording);
      if (msg.gesture !== undefined) setCurrentGesture(msg.gesture);
      if (msg.frame_count !== undefined) setFrameCount(msg.frame_count);
    }
    if (msg.type === "saved") {
      showToast(`Saved ${msg.samples_saved} samples to ${profile} profile`);
      setTotalCollected(0);
    }
    if (msg.type === "cleared") setTotalCollected(0);
  }, [profile]);

  const startCollection = useCallback(async () => { await start(); connect(onMessage); setActive(true); }, [start, connect, onMessage]);
  const stopCollection = useCallback(() => { if (intervalRef.current) clearInterval(intervalRef.current); stop(); disconnect(); setActive(false); setResult(null); }, [stop, disconnect]);

  useEffect(() => {
    if (active && connected && isActive) {
      intervalRef.current = setInterval(() => { const f = captureFrame(); if (f) send(JSON.stringify({ action: "frame", frame: f })); }, 100);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [active, connected, isActive, captureFrame, send]);

  const progress = frameCount / 400;

  return (
    <div className="space-y-5 max-w-[1400px]">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Collect Data</h1>
          <p className="text-xs text-[var(--muted)] mt-0.5">Record gesture samples for model training</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={profile} onChange={(e) => setProfile(e.target.value)} disabled={active} className="input text-xs py-1.5">
            {profiles.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <div className="flex items-center gap-1">
            <input type="text" value={newProfile} onChange={(e) => setNewProfile(e.target.value)}
              placeholder="New profile" className="input text-xs py-1.5 w-24"
              onKeyDown={(e) => e.key === "Enter" && addProfile()} />
            <button onClick={addProfile} className="btn-primary py-1.5 px-2.5 text-xs">+</button>
          </div>
        </div>
      </div>

      {toast && (
        <div className={`card p-3 text-xs ${toast.type === "success" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-400" : "border-blue-500/30 bg-blue-500/5 text-blue-400"}`}>
          {toast.msg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8">
          <div className="card overflow-hidden">
            <div className="card-header">
              <span>Camera</span>
              <div className="flex items-center gap-2">
                {totalCollected > 0 && <span className="badge bg-blue-500/10 text-blue-400">{totalCollected} buffered</span>}
                {active && <span className="badge bg-emerald-500/10 text-emerald-400"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />Active</span>}
              </div>
            </div>
            <div className="relative bg-black aspect-video">
              <video ref={videoRef} className="w-full h-full object-cover scale-x-[-1]" playsInline muted />
              <canvas ref={canvasRef} className="hidden" />
              {result?.landmarks && <HandCanvas landmarks={result.landmarks} />}

              {recording && (
                <div className="absolute top-3 left-3 right-3">
                  <div className="bg-black/70 backdrop-blur-sm rounded-lg p-2.5">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        <span className="text-xs font-medium text-red-400">Recording: {currentGesture?.replace(/_/g, " ")}</span>
                      </div>
                      <span className="text-xs text-white/70 font-mono">{frameCount}/400</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full transition-all duration-75" style={{ width: `${progress * 100}%` }} />
                    </div>
                  </div>
                </div>
              )}

              {!active && (
                <div className="absolute inset-0 bg-[var(--surface)]/95 flex flex-col items-center justify-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--card-hover)] flex items-center justify-center">
                    <svg className="w-7 h-7 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m-4.93-4.93l-.707.707M3 12h2m14 0h2" />
                    </svg>
                  </div>
                  <p className="text-sm text-[var(--muted)]">Ready to collect data</p>
                  <button onClick={startCollection} className="btn-primary">Start Camera</button>
                </div>
              )}
            </div>

            {active && (
              <div className="px-4 py-2.5 flex items-center justify-between border-t">
                <div className="flex items-center gap-2">
                  <button onClick={() => send(JSON.stringify({ action: "save" }))} disabled={totalCollected === 0}
                    className="btn-ghost text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-30 disabled:cursor-not-allowed">
                    Save ({totalCollected})
                  </button>
                  <button onClick={() => { send(JSON.stringify({ action: "clear" })); setTotalCollected(0); }}
                    disabled={totalCollected === 0}
                    className="btn-ghost text-orange-400 hover:text-orange-300 hover:bg-orange-500/10 disabled:opacity-30 disabled:cursor-not-allowed">
                    Clear
                  </button>
                </div>
                <button onClick={stopCollection} className="btn-ghost text-red-400 hover:text-red-300 hover:bg-red-500/10">
                  Stop Camera
                </button>
              </div>
            )}
          </div>
          {camError && <p className="mt-2 text-red-400 text-xs">{camError}</p>}
        </div>

        {/* Gesture grid */}
        <div className="xl:col-span-4 space-y-5">
          <div className="card">
            <div className="card-header">
              <span>Select Gesture</span>
              <span className="text-[0.625rem] text-[var(--muted)]">400 frames each</span>
            </div>
            <div className="p-2 space-y-1">
              {GESTURES.map((g) => {
                const isRecording = recording && currentGesture === g.key;
                return (
                  <button
                    key={g.key}
                    onClick={() => {
                      if (isRecording) send(JSON.stringify({ action: "stop_recording" }));
                      else { send(JSON.stringify({ action: "start_recording", gesture: g.key })); setCurrentGesture(g.key); setFrameCount(0); setRecording(true); }
                    }}
                    disabled={!active || !connected || (recording && !isRecording)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all disabled:opacity-25 disabled:cursor-not-allowed ${
                      isRecording ? "bg-red-500/10 ring-1 ring-red-500/30" : "hover:bg-[var(--card-hover)]"
                    }`}
                  >
                    <span className="text-xl">{g.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium">{g.label}</p>
                      <p className="text-[0.625rem] text-[var(--muted)]">{g.key}</p>
                    </div>
                    {isRecording ? (
                      <span className="text-[0.625rem] text-red-400 font-mono">{frameCount}/400</span>
                    ) : (
                      <svg className="w-3.5 h-3.5 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                        <circle cx="12" cy="12" r="10" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card p-4">
            <p className="text-xs font-semibold mb-2">Workflow</p>
            <ol className="text-[0.6875rem] text-[var(--muted)] space-y-1.5 list-decimal list-inside">
              <li>Start camera above</li>
              <li>Select a gesture and hold it steady</li>
              <li>400 frames auto-captured</li>
              <li>Repeat for all 8 gestures</li>
              <li>Click <span className="text-emerald-400">Save</span> to persist</li>
              <li>Go to <span className="text-[var(--foreground)]">Train Model</span></li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
