"use client";

interface ConfirmationRingProps {
  progress: number; // 0 to 1
  gesture: string | null;
  active: boolean;
}

export default function ConfirmationRing({ progress, gesture, active }: ConfirmationRingProps) {
  if (!active || !gesture || gesture === "uncertain") return null;

  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);
  const isConfirmed = progress >= 1;

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative w-16 h-16">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
          {/* Background circle */}
          <circle
            cx="32" cy="32" r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="4"
          />
          {/* Progress arc */}
          <circle
            cx="32" cy="32" r={radius}
            fill="none"
            stroke={isConfirmed ? "#22c55e" : "#3b82f6"}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-100"
          />
        </svg>
        {isConfirmed && (
          <div className="absolute inset-0 flex items-center justify-center">
            <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        )}
      </div>
      <span className="text-xs text-[var(--muted)]">
        {isConfirmed ? "Confirmed!" : "Hold steady..."}
      </span>
    </div>
  );
}
