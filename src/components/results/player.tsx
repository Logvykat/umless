"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { MILESTONES } from "@/components/recording/ring-geometry";
import { Button } from "@/components/ui/button";
import { cn, formatTime } from "@/lib/utils";

// The ring's dither, laid flat: 2px dots on a 4px grid.
const PITCH = 4;
const DOT_RADIUS = 1;
const COLUMN = 2 * PITCH; // two dots wide, one dot of air
const UPCOMING_ALPHA = 0.22;

interface PlayerProps {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  playing: boolean;
  onToggle: () => void;
  /** Length of the audio. A fresh recording doesn't know its own duration. */
  durationSec: number;
  /** Loudness over time, 0–1. */
  waveform: number[];
  /** Stopwatch seconds per second of audio; 1 outside dev. */
  speed: number;
}

export function Player({
  audioRef,
  playing,
  onToggle,
  durationSec,
  waveform,
  speed,
}: PlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [position, setPosition] = useState(0);
  const total = durationSec * speed;
  const reached = MILESTONES.filter(({ atSec }) => atSec <= total);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let drawnKey = "";
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = Math.min(audioRef.current?.currentTime ?? 0, durationSec);
      setPosition(Math.round(now * 10) / 10); // no re-render while unchanged

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const dpr = window.devicePixelRatio;
      const playedX = (now / durationSec) * width;
      const color = getComputedStyle(canvas).color;
      const key = [width, height, dpr, Math.round(playedX / PITCH), color].join();
      if (key === drawnKey) return;
      drawnKey = key;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = color;

      const columns = Math.floor((width + PITCH) / (COLUMN + PITCH));
      const reach = Math.floor((height / 2 - DOT_RADIUS) / PITCH); // rows above the middle
      for (let c = 0; c < columns; c++) {
        const from = Math.floor((c / columns) * waveform.length);
        const to = Math.max(from + 1, Math.floor(((c + 1) / columns) * waveform.length));
        const rows = Math.round(Math.max(...waveform.slice(from, to), 0) * reach);
        for (let dot = 0; dot < 2; dot++) {
          const x = c * (COLUMN + PITCH) + dot * PITCH + DOT_RADIUS;
          ctx.globalAlpha = x <= playedX ? 1 : UPCOMING_ALPHA;
          ctx.beginPath();
          for (let row = -rows; row <= rows; row++) {
            const y = height / 2 + row * PITCH;
            ctx.moveTo(x + DOT_RADIUS, y);
            ctx.arc(x, y, DOT_RADIUS, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [audioRef, durationSec, waveform]);

  const seek = (seconds: number) => {
    if (audioRef.current) audioRef.current.currentTime = seconds;
    setPosition(seconds);
  };

  return (
    <div
      role="group"
      aria-label="Your recording"
      className="flex min-w-0 flex-1 items-center gap-sm rounded-full border border-border bg-card-surface py-2 pr-5 pl-2 md:gap-md md:pr-7"
    >
      <Button
        size="icon-2xl"
        className="shrink-0"
        aria-label={playing ? "Pause" : "Listen back"}
        onClick={onToggle}
      >
        {playing ? <Pause /> : <Play className="translate-x-px" />}
      </Button>

      <Time seconds={position * speed} />

      <div className="relative h-12 min-w-0 flex-1 rounded-lg has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
        <div className={cn("absolute inset-0", reached.length > 0 && "md:top-4")}>
          <canvas ref={canvasRef} aria-hidden className="size-full text-foreground" />
        </div>
        {reached.map(({ label, atSec }) => (
          <span
            key={label}
            aria-hidden
            className="absolute inset-y-0 border-l border-foreground/40 pl-1 text-paragraph-mini leading-none font-semibold"
            style={{ left: `${(atSec / total) * 100}%` }}
          >
            {/* No room for labels on phones, or right at the end. */}
            {atSec < total * 0.97 && <span className="hidden md:inline">{label}</span>}
          </span>
        ))}
        <input
          type="range"
          aria-label="Position"
          aria-valuetext={`${formatTime(position * speed)} of ${formatTime(total)}`}
          min={0}
          max={durationSec}
          step={0.1}
          value={position}
          onChange={(event) => seek(Number(event.target.value))}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>

      <Time seconds={total} />
    </div>
  );
}

function Time({ seconds }: { seconds: number }) {
  return (
    <span className="shrink-0 font-display text-paragraph-regular font-semibold tabular-nums">
      {formatTime(seconds)}
    </span>
  );
}
