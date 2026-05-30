"use client";

interface HistoryEntry {
  gesture: string;
  command: string;
  confidence: number;
  timestamp: number;
}

interface GestureHistoryProps {
  history: HistoryEntry[];
}

const GESTURE_ICONS: Record<string, string> = {
  open_palm: "🖐️",
  fist: "✊",
  index_up: "☝️",
  index_down: "👇",
  two_fingers_left: "👈",
  two_fingers_right: "👉",
  victory: "✌️",
  thumbs_up: "👍",
};

export default function GestureHistory({ history }: GestureHistoryProps) {
  if (history.length === 0) {
    return (
      <div className="text-center text-[var(--muted)] text-xs py-6">
        No gestures detected yet. Start recognition to see history.
      </div>
    );
  }

  return (
    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
      {history.map((entry, i) => {
        const time = new Date(entry.timestamp);
        const timeStr = time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        return (
          <div
            key={`${entry.timestamp}-${i}`}
            className="flex items-center gap-3 px-3 py-2 bg-white/[0.02] rounded-lg"
          >
            <span className="text-lg">{GESTURE_ICONS[entry.gesture] || "?"}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium truncate">
                  {entry.gesture.replace(/_/g, " ")}
                </span>
                <span className="text-xs text-[var(--muted)] ml-2 shrink-0">{timeStr}</span>
              </div>
              <div className="flex items-center justify-between mt-0.5">
                <span className="text-xs text-blue-400">{entry.command}</span>
                <span className="text-xs text-[var(--muted)]">
                  {(entry.confidence * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
