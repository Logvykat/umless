"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { MILESTONES } from "@/components/recording/ring-geometry";
import { Button } from "@/components/ui/button";
import { cn, formatTime } from "@/lib/utils";

const BAR = 3; // also the height of a bar in silence, which makes it a dot
const GAP = 3;
const UPCOMING_ALPHA = 0.35;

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
      const key = [width, height, dpr, Math.floor(playedX / (BAR + GAP)), color].join();
      if (key === drawnKey) return;
      drawnKey = key;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = color;

      const bars = Math.floor((width + GAP) / (BAR + GAP));
      for (let b = 0; b < bars; b++) {
        const from = Math.floor((b / bars) * waveform.length);
        const to = Math.max(from + 1, Math.floor(((b + 1) / bars) * waveform.length));
        const loudest = Math.max(...waveform.slice(from, to), 0);
        const x = b * (BAR + GAP);
        const barHeight = BAR + loudest * (height - BAR);
        ctx.globalAlpha = x + BAR <= playedX ? 1 : UPCOMING_ALPHA;
        ctx.beginPath();
        ctx.roundRect(x, (height - barHeight) / 2, BAR, barHeight, BAR / 2);
        ctx.fill();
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
      className="player-unroll flex min-w-0 flex-1 items-center gap-sm rounded-full bg-primary py-3 pr-6 pl-3 text-primary-foreground md:gap-lg md:pr-8"
    >
      <Button
        variant="secondary"
        size="icon-2xl"
        className="shrink-0 md:size-14"
        aria-label={playing ? "Pause" : "Listen back"}
        onClick={onToggle}
      >
        {playing ? <Pause /> : <Play className="translate-x-px" />}
      </Button>

      <Time seconds={position * speed} />

      <div className="relative h-12 min-w-0 md:h-14 flex-1 rounded-lg has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
        <div className={cn("absolute inset-0", reached.length > 0 && "md:top-4")}>
          <canvas ref={canvasRef} aria-hidden className="size-full" />
        </div>
        {reached.map(({ label, atSec }) => (
          <span
            key={label}
            aria-hidden
            className="absolute inset-y-0 border-l border-current/50 pl-1 text-paragraph-mini leading-none font-semibold"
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
