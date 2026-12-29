"use client";

import { useEffect, useRef, useState } from "react";
import { cn, formatTime } from "@/lib/utils";
import {
  ARC_DOTS,
  MILESTONES,
  SEGMENT_PATHS,
  VIEW_SIZE,
  clampedAngle,
  drawProgress,
  sweepAngle,
} from "./ring-geometry";

/** The painted edge eases toward the real one, so a restart drains instead of snapping. */
const FOLLOW_MS = 110;
const HALF = VIEW_SIZE / 2;

interface TimerRingProps {
  /** Should be referentially stable: a new function restarts the paint loop. */
  getElapsedMs: () => number;
  /** Playback position, or null when nothing has been played. Must be stable too. */
  getPlayedMs?: () => number | null;
  /** Lifts the time to make room for the play button. */
  raised?: boolean;
}

export function TimerRing({ getElapsedMs, getPlayedMs, raised = false }: TimerRingProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Survives a change of clock, so moving to the results doesn't refill the ring.
  const paintedRef = useRef(0);
  const [seconds, setSeconds] = useState(0);
  const [playedSeconds, setPlayedSeconds] = useState<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const segments = new Path2D(SEGMENT_PATHS.join(" "));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let painted = paintedRef.current;
    let lastPainted = -1;
    let lastPlayed = Infinity;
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

      const playedMs = getPlayedMs?.() ?? null;
      setPlayedSeconds(playedMs === null ? null : Math.floor(playedMs / 1000));
      const played = playedMs === null ? Infinity : clampedAngle(playedMs / 1000);

      const target = sweepAngle(elapsedSec);
      const follow = 1 - Math.exp(-(now - lastFrame) / FOLLOW_MS);
      lastFrame = now;
      painted += (target - painted) * (reduceMotion.matches ? 1 : follow);
      if (Math.abs(target - painted) < 0.01) painted = target;
      paintedRef.current = painted;

      if (Math.abs(painted - lastPainted) > 0.005 || played !== lastPlayed) {
        drawProgress(ctx, painted, getComputedStyle(canvas).color, segments, played);
        lastPainted = painted;
        lastPlayed = played;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [getElapsedMs, getPlayedMs]);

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
        <span className={cn("timer-ring-time", raised && "is-raised")}>
          {formatTime(playedSeconds ?? seconds)}
        </span>
      </div>
    </div>
  );
}
