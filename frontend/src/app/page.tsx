"use client";

import dynamic from "next/dynamic";
import { useState, useEffect, useRef, useCallback } from "react";
import { useWebcam } from "@/hooks/useWebcam";
import { useWebSocket } from "@/hooks/useWebSocket";
import { API_BASE } from "@/lib/config";
import HandCanvas from "@/components/HandCanvas";
import GestureHistory from "@/components/GestureHistory";
import ConfirmationRing from "@/components/ConfirmationRing";

const DroneSimulator = dynamic(() => import("@/components/DroneSimulator"), { ssr: false });

const ICONS: Record<string, string> = {
  open_palm: "🖐️", fist: "✊", index_up: "☝️", index_down: "👇",
  two_fingers_left: "👈", two_fingers_right: "👉", victory: "✌️", thumbs_up: "👍",
};

const CMD_COLORS: Record<string, string> = {
  "HOVER / STAY": "text-blue-400", LAND: "text-red-400", ASCEND: "text-green-400",
  DESCEND: "text-orange-400", "MOVE LEFT": "text-purple-400", "MOVE RIGHT": "text-purple-400",
  "MOVE FORWARD": "text-cyan-400", TAKEOFF: "text-emerald-400",
};

const CMD_BG: Record<string, string> = {
  "HOVER / STAY": "bg-blue-500/10", LAND: "bg-red-500/10", ASCEND: "bg-green-500/10",
  DESCEND: "bg-orange-500/10", "MOVE LEFT": "bg-purple-500/10", "MOVE RIGHT": "bg-purple-500/10",
  "MOVE FORWARD": "bg-cyan-500/10", TAKEOFF: "bg-emerald-500/10",
};

interface Result {
  gesture: string | null;
  confidence: number;
  command: string | null;
  fps: number;
  hand_detected: boolean;
  landmarks: { x: number; y: number; z: number }[] | null;
}

interface HistoryEntry {
  gesture: string;
  command: string;
  confidence: number;
  timestamp: number;
}

const CONFIRM_MS = 1500;

export default function Dashboard() {
  const { videoRef, canvasRef, isActive, error: camError, start, stop, captureFrame } = useWebcam();
  const { connected, connect, disconnect, send } = useWebSocket("/ws/recognize");

  const [result, setResult] = useState<Result | null>(null);
  const [modelReady, setModelReady] = useState<boolean | null>(null);
  const [streaming, setStreaming] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [confirmGesture, setConfirmGesture] = useState<string | null>(null);
  const [confirmProgress, setConfirmProgress] = useState(0);
  const [confirmedCommand, setConfirmedCommand] = useState<string | null>(null);
  const confirmStartRef = useRef(0);
  const confirmGestureRef = useRef<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((r) => r.json())
      .then((d) => setModelReady(d.model_loaded))
      .catch(() => setModelReady(false));
  }, []);

  const onMessage = useCallback((data: unknown) => {
    const r = data as Result;
    setResult(r);
    const g = r.gesture;
    if (g && g !== "uncertain" && r.command) {
      if (g === confirmGestureRef.current) {
        const progress = Math.min((Date.now() - confirmStartRef.current) / CONFIRM_MS, 1);
        setConfirmProgress(progress);
        if (progress >= 1 && confirmedCommand !== r.command) {
          setConfirmedCommand(r.command);
          setHistory((prev) => [
            { gesture: g, command: r.command!, confidence: r.confidence, timestamp: Date.now() },
            ...prev.slice(0, 49),
          ]);
        }
      } else {
        confirmGestureRef.current = g;
        confirmStartRef.current = Date.now();
        setConfirmProgress(0);
        setConfirmGesture(g);
        setConfirmedCommand(null);
      }
    } else {
      confirmGestureRef.current = null;
      setConfirmProgress(0);
      setConfirmGesture(null);
      setConfirmedCommand(null);
    }
  }, [confirmedCommand]);

  const startStreaming = useCallback(async () => {
    await start();
    connect(onMessage);
    setStreaming(true);
  }, [start, connect, onMessage]);

  const stopStreaming = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    stop(); disconnect();
    setStreaming(false); setResult(null);
    setConfirmProgress(0); setConfirmGesture(null); setConfirmedCommand(null);
  }, [stop, disconnect]);

  useEffect(() => {
    if (streaming && connected && isActive) {
      intervalRef.current = setInterval(() => {
        const f = captureFrame();
        if (f) send(f);
      }, 100);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [streaming, connected, isActive, captureFrame, send]);

  const detected = result?.gesture && result.gesture !== "uncertain";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-xs text-[var(--muted)] mt-0.5">Real-time gesture recognition and drone control</p>
        </div>
        <div className="flex items-center gap-2">
          {streaming && result && (
            <span className="badge bg-[var(--surface)] text-[var(--muted)]">{result.fps} FPS</span>
          )}
          <span className={`badge ${connected ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-emerald-400" : "bg-red-400"}`} />
            {connected ? "Live" : "Offline"}
          </span>
        </div>
      </div>

      {modelReady === false && (
        <div className="card p-3 border-orange-500/30 bg-orange-500/5 text-orange-300 text-xs">
          No model loaded. Train a model first or check that the backend is running on port 8002.
        </div>
      )}

      {/* Status strip - 4 stat cards across the top */}
      <div className="grid grid-cols-4 gap-3">
        <div className={`card p-3 flex items-center gap-3 ${detected ? "border-emerald-500/30" : ""}`}>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-xl shrink-0 ${detected ? "bg-emerald-500/10" : "bg-[var(--surface)]"}`}>
            {detected ? ICONS[result!.gesture!] || "?" : "—"}
          </div>
          <div className="min-w-0">
            <p className="text-[0.6rem] uppercase tracking-wider text-[var(--muted)]">Gesture</p>
            <p className={`text-sm font-bold truncate ${detected ? "text-emerald-400" : "text-[var(--muted)]"}`}>
              {detected ? result!.gesture!.replace(/_/g, " ") : "None"}
            </p>
          </div>
        </div>

        <div className={`card p-3 flex items-center gap-3 ${confirmedCommand ? "border-blue-500/30" : ""}`}>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${confirmedCommand ? CMD_BG[confirmedCommand] || "bg-blue-500/10" : "bg-[var(--surface)]"}`}>
            {confirmedCommand ? (
              <svg className={`w-5 h-5 ${CMD_COLORS[confirmedCommand] || "text-blue-400"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <span className="text-[var(--muted)] text-lg">—</span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[0.6rem] uppercase tracking-wider text-[var(--muted)]">Command</p>
            <p className={`text-sm font-bold truncate ${confirmedCommand ? CMD_COLORS[confirmedCommand] || "text-blue-400" : "text-[var(--muted)]"}`}>
              {confirmedCommand || (confirmGesture ? `Hold ${((1 - confirmProgress) * 1.5).toFixed(1)}s` : "None")}
            </p>
          </div>
        </div>

        <div className="card p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-[var(--surface)] shrink-0">
            <span className="text-sm font-bold text-[var(--accent)]">{result?.confidence ? `${(result.confidence * 100).toFixed(0)}` : "—"}</span>
          </div>
          <div className="min-w-0">
            <p className="text-[0.6rem] uppercase tracking-wider text-[var(--muted)]">Confidence</p>
            <div className="h-1.5 rounded-full bg-[var(--surface)] overflow-hidden mt-1 w-full">
              <div className={`h-full rounded-full transition-all duration-200 ${
                (result?.confidence || 0) > 0.85 ? "bg-emerald-500" : (result?.confidence || 0) > 0.5 ? "bg-orange-500" : "bg-red-500"
              }`} style={{ width: `${(result?.confidence || 0) * 100}%` }} />
            </div>
          </div>
        </div>

        <div className="card p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-[var(--surface)] shrink-0">
            <span className="text-sm font-bold text-purple-400">{history.length}</span>
          </div>
          <div className="min-w-0">
            <p className="text-[0.6rem] uppercase tracking-wider text-[var(--muted)]">Commands Sent</p>
            <p className="text-sm font-bold text-[var(--muted-foreground)]">
              {streaming ? "Recording" : "Idle"}
            </p>
          </div>
        </div>
      </div>

      {/* Main content: 2 rows */}
      {/* Row 1: Camera + Drone Sim side by side */}
      <div className="grid grid-cols-5 gap-4">
        {/* Camera feed - takes 3/5 */}
        <div className="col-span-3">
          <div className="card overflow-hidden h-full">
            <div className="card-header">
              <span>Camera Feed</span>
              {streaming && (
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-[0.6875rem] text-red-400 font-medium">LIVE</span>
                  </span>
                  <button onClick={stopStreaming} className="btn-ghost text-red-400 hover:text-red-300 hover:bg-red-500/10 py-1 px-2 text-[0.625rem]">
                    Stop
                  </button>
                </div>
              )}
            </div>
            <div className="relative bg-black aspect-[16/10]">
              <video ref={videoRef} className="w-full h-full object-cover scale-x-[-1]" playsInline muted />
              <canvas ref={canvasRef} className="hidden" />
              {result?.landmarks && <HandCanvas landmarks={result.landmarks} />}

              {streaming && confirmGesture && (
                <div className="absolute top-3 right-3">
                  <ConfirmationRing progress={confirmProgress} gesture={confirmGesture} active />
                </div>
              )}

              {streaming && (
                <div className="absolute bottom-3 left-3">
                  <span className="badge bg-black/60 backdrop-blur-sm text-white/80 text-[0.6rem]">
                    {result?.hand_detected ? "Hand detected" : "No hand in frame"}
                  </span>
                </div>
              )}

              {!streaming && (
                <div className="absolute inset-0 bg-[var(--surface)]/95 flex flex-col items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[var(--card-hover)] flex items-center justify-center">
                    <svg className="w-6 h-6 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
                    </svg>
                  </div>
                  <p className="text-xs text-[var(--muted)]">Camera inactive</p>
                  <button onClick={startStreaming} disabled={modelReady === false} className="btn-primary text-xs">
                    Start Recognition
                  </button>
                </div>
              )}
            </div>
          </div>
          {camError && <p className="mt-2 text-red-400 text-xs">{camError}</p>}
        </div>

        {/* Drone Simulator - takes 2/5 */}
        <div className="col-span-2">
          <div className="card overflow-hidden h-full flex flex-col">
            <div className="card-header">
              <span>Drone Simulator</span>
              {confirmedCommand && (
                <span className={`badge bg-[var(--surface)] text-[0.6rem] ${CMD_COLORS[confirmedCommand] || ""}`}>
                  {confirmedCommand}
                </span>
              )}
            </div>
            <div className="flex-1 min-h-[250px]">
              <DroneSimulator command={confirmedCommand} />
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Gesture quick ref + History */}
      <div className="grid grid-cols-5 gap-4">
        {/* Gesture reference - horizontal compact */}
        <div className="col-span-3">
          <div className="card">
            <div className="card-header">
              <span>Gesture Reference</span>
              <span className="text-[0.6rem] text-[var(--muted)]">8 gestures mapped to commands</span>
            </div>
            <div className="p-3 grid grid-cols-4 gap-2">
              {Object.entries(ICONS).map(([g, icon]) => {
                const active = result?.gesture === g;
                const cmdMap: Record<string, string> = {
                  open_palm: "HOVER", fist: "LAND", index_up: "UP", index_down: "DOWN",
                  two_fingers_left: "LEFT", two_fingers_right: "RIGHT", victory: "FWD", thumbs_up: "TAKEOFF",
                };
                return (
                  <div key={g} className={`flex items-center gap-2 px-2.5 py-2 rounded-lg transition-all ${
                    active ? "bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]/30" : "bg-[var(--surface)]"
                  }`}>
                    <span className="text-lg">{icon}</span>
                    <div className="min-w-0">
                      <p className={`text-[0.6875rem] font-medium truncate ${active ? "text-[var(--foreground)]" : "text-[var(--muted-foreground)]"}`}>
                        {g.replace(/_/g, " ")}
                      </p>
                      <p className="text-[0.5625rem] text-[var(--muted)]">{cmdMap[g]}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* History */}
        <div className="col-span-2">
          <div className="card h-full flex flex-col">
            <div className="card-header">
              <span>Command History</span>
              {history.length > 0 && (
                <button onClick={() => setHistory([])} className="text-[0.6rem] text-[var(--muted)] hover:text-[var(--foreground)]">
                  Clear
                </button>
              )}
            </div>
            <div className="p-2 flex-1 overflow-hidden">
              <GestureHistory history={history} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
