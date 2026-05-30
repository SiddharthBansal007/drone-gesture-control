"use client";

import { useRef, useEffect, useCallback } from "react";

// MediaPipe hand connections (pairs of landmark indices)
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // index
  [0, 9], [9, 10], [10, 11], [11, 12],  // middle
  [0, 13], [13, 14], [14, 15], [15, 16],// ring
  [0, 17], [17, 18], [18, 19], [19, 20],// pinky
  [5, 9], [9, 13], [13, 17],            // palm
];

interface Landmark {
  x: number;
  y: number;
  z: number;
}

interface HandCanvasProps {
  landmarks: Landmark[] | null;
}

export default function HandCanvas({ landmarks }: HandCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Match canvas internal resolution to its displayed size
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);

    if (!landmarks || landmarks.length !== 21) return;

    // Landmarks come from the backend's flipped frame, which matches the CSS-mirrored video
    const lm = landmarks.map((p) => ({
      x: p.x * w,
      y: p.y * h,
    }));

    // Draw connections
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = 2;
    for (const [i, j] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(lm[i].x, lm[i].y);
      ctx.lineTo(lm[j].x, lm[j].y);
      ctx.stroke();
    }

    // Draw landmarks
    for (let i = 0; i < lm.length; i++) {
      ctx.beginPath();
      ctx.arc(lm[i].x, lm[i].y, i === 0 ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? "#ef4444" : "#22c55e";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }, [landmarks]);

  useEffect(() => {
    draw();
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}
