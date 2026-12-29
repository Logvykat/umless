"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  ARC_DOTS,
  MILESTONES,
  SEGMENT_PATHS,
  VIEW_SIZE,
  drawProgress,
  sweepAngle,
} from "./ring-geometry";

/** The painted edge eases toward the real one, so a restart drains instead of snapping. */
const FOLLOW_MS = 110;
const HALF = VIEW_SIZE / 2;

function formatTime(sec: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
}

interface TimerRingProps {
  /** Must be referentially stable: a new function restarts the paint loop. */
  getElapsedMs: () => number;
}

export function TimerRing({ getElapsedMs }: TimerRingProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const segments = new Path2D(SEGMENT_PATHS.join(" "));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let painted = 0;
    let lastPainted = -1;
    let lastFrame = performance.now();
    let frame = 0;

    const resize = () => {
      const size = Math.round(canvas.clientWidth * window.devicePixelRatio);
      if (canvas.width === size) return;
      canvas.width = size;
      canvas.height = size;
      lastPainted = -1;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const tick = (now: number) => {
      const elapsedSec = getElapsedMs() / 1000;
      setSeconds(Math.floor(elapsedSec)); // no re-render while the value is unchanged

      const target = sweepAngle(elapsedSec);
      const follow = 1 - Math.exp(-(now - lastFrame) / FOLLOW_MS);
      lastFrame = now;
      painted += (target - painted) * (reduceMotion.matches ? 1 : follow);
      if (Math.abs(target - painted) < 0.01) painted = target;

      if (Math.abs(painted - lastPainted) > 0.005) {
        drawProgress(ctx, painted, getComputedStyle(canvas).color, segments);
        lastPainted = painted;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [getElapsedMs]);

  const sweep = sweepAngle(seconds);

  return (
    <div className="timer-ring relative aspect-square">
      <svg
        aria-hidden
        viewBox={`${-HALF} ${-HALF} ${VIEW_SIZE} ${VIEW_SIZE}`}
        className="absolute inset-0 size-full"
      >
        {SEGMENT_PATHS.map((d) => (
          <path key={d} d={d} className="fill-timer-track" />
        ))}

        <g className="fill-primary">
          {ARC_DOTS.map(({ deg, x, y }) => (
            <circle
              key={deg}
              cx={x}
              cy={y}
              r={2}
              className={cn(
                "transition-opacity duration-500",
                sweep < deg && "opacity-25"
              )}
            />
          ))}
          {MILESTONES.map(({ label, atSec, dot }) => (
            <g key={label} transform={`translate(${dot.x} ${dot.y})`}>
              <circle
                r={4}
                className={cn(
                  "milestone-marker",
                  seconds >= atSec ? "is-reached" : "opacity-25"
                )}
              />
            </g>
          ))}
        </g>

        {MILESTONES.map(({ label, angle, text }) => (
          <text
            key={label}
            transform={`translate(${text.x} ${text.y}) rotate(${angle})`}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-foreground font-display text-timer-milestone font-semibold"
          >
            {label}
          </text>
        ))}
      </svg>

      <canvas
        ref={canvasRef}
        aria-hidden
        className="absolute inset-0 size-full text-foreground"
      />

      <div
        role="timer"
        className="absolute inset-0 flex items-center justify-center font-display text-timer-display font-bold tracking-[-1.5px] tabular-nums text-foreground"
      >
        {formatTime(seconds)}
      </div>
    </div>
  );
}
