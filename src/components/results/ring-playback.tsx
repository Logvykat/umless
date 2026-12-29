"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import {
  BAND_R,
  BAND_WIDTH,
  VIEW_SIZE,
  bandArc,
  clampedAngle,
  timeAtAngle,
} from "@/components/recording/ring-geometry";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/utils";

const PLAYHEAD_R = 10;
const PLAYHEAD_VOICE_R = 6; // added at full loudness
const PLAYHEAD_TOUCH_R = 26;
const FOLLOW_MS = 70;
const HALF = VIEW_SIZE / 2;

interface RingPlaybackProps {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  playing: boolean;
  onToggle: () => void;
  /** Length of the audio. A fresh recording doesn't know its own duration. */
  durationSec: number;
  /** Seconds into the audio, or null when not started. Must be stable. */
  getPosition: () => number | null;
  /** The take's loudness at the playhead, 0-1. Must be stable. */
  getLevel: () => number;
  /** Ring seconds per second of audio; 1 outside dev. */
  speed: number;
}

/**
 * Lies over the timer ring and turns it into a player. The recorded dots stay as they
 * are; a small circle travels through them, swelling a little with the voice.
 */
export function RingPlayback({
  audioRef,
  playing,
  onToggle,
  durationSec,
  getPosition,
  getLevel,
  speed,
}: RingPlaybackProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const playheadRef = useRef<SVGGElement>(null);
  const circleRef = useRef<SVGCircleElement>(null);
  const draggingRef = useRef(false);
  const [seconds, setSeconds] = useState(0);
  const start = clampedAngle(0);
  const end = clampedAngle(durationSec * speed);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let angle = clampedAngle(0);
    let level = 0;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const follow = reduceMotion.matches ? 1 : 1 - Math.exp(-(now - last) / FOLLOW_MS);
      last = now;
      const position = getPosition() ?? 0;
      setSeconds(Math.round(position * 10) / 10); // no re-render while unchanged
      angle += (clampedAngle(position * speed) - angle) * follow;
      const voice = playing && !reduceMotion.matches ? getLevel() : 0;
      level += (voice - level) * follow;
      playheadRef.current?.setAttribute("transform", `rotate(${angle.toFixed(2)})`);
      circleRef.current?.setAttribute("r", (PLAYHEAD_R + level * PLAYHEAD_VOICE_R).toFixed(2));
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [getPosition, getLevel, playing, speed]);

  const seek = (to: number) => {
    const audio = audioRef.current;
    if (audio) audio.currentTime = Math.min(Math.max(to, 0), durationSec);
  };

  const seekToPointer = (event: React.PointerEvent) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return;
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    let angle = ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360;
    // Past the end of the take, stick to whichever end is nearer.
    if (angle > end) angle = angle - end < 360 - angle ? end : start;
    seek(timeAtAngle(angle) / speed);
  };

  const release = () => {
    draggingRef.current = false;
  };

  return (
    <div className="ring-playback absolute inset-0">
      <input
        type="range"
        className="sr-only"
        aria-label="Position"
        aria-valuetext={`${formatTime(seconds * speed)} of ${formatTime(durationSec * speed)}`}
        min={0}
        max={durationSec}
        step={1}
        value={seconds}
        onChange={(event) => seek(Number(event.target.value))}
      />
      <svg
        ref={svgRef}
        aria-hidden
        viewBox={`${-HALF} ${-HALF} ${VIEW_SIZE} ${VIEW_SIZE}`}
        className="pointer-events-none absolute inset-0 size-full"
      >
        <g
          className="ring-playback-track"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            draggingRef.current = true;
            seekToPointer(event);
          }}
          onPointerMove={(event) => {
            if (draggingRef.current) seekToPointer(event);
          }}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <path d={bandArc(start, end)} fill="none" stroke="transparent" strokeWidth={BAND_WIDTH} />
          <g ref={playheadRef} transform={`rotate(${start})`}>
            <circle cy={-BAND_R} r={PLAYHEAD_TOUCH_R} fill="transparent" />
            <circle
              ref={circleRef}
              cy={-BAND_R}
              r={PLAYHEAD_R}
              className="playhead fill-primary stroke-background"
              strokeWidth={4}
            />
          </g>
        </g>
      </svg>
      <Button
        size="icon-2xl"
        className="ring-playback-button hover-ring-primary absolute top-1/2 left-1/2"
        aria-label={playing ? "Pause" : "Listen back"}
        onClick={onToggle}
      >
        {playing ? <Pause /> : <Play className="translate-x-px" />}
      </Button>
    </div>
  );
}
