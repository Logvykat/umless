"use client";

import { useEffect, useRef, useState } from "react";
import {
  PLAYHEAD_ORBIT_R,
  SEEK_WIDTH,
  VIEW_SIZE,
  clampedAngle,
  seekArc,
  timeAtAngle,
} from "@/components/recording/ring-geometry";
import { formatTime } from "@/lib/utils";

const PLAYHEAD_R = 7;
const PLAYHEAD_VOICE_R = 4; // added at full loudness
const PLAYHEAD_TOUCH_R = 26;
const FOLLOW_MS = 70;
const HALF = VIEW_SIZE / 2;

interface RingPlaybackProps {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  playing: boolean;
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
 * are; a small circle travels along their inner edge, swelling a little with the voice.
 */
export function RingPlayback({
  audioRef,
  playing,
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
      const started = getPosition();
      const position = started ?? 0;
      playheadRef.current?.classList.toggle("is-shown", started !== null);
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
          <path d={seekArc(start, end)} fill="none" stroke="transparent" strokeWidth={SEEK_WIDTH} />
          <g ref={playheadRef} transform={`rotate(${start})`}>
            <circle cy={-PLAYHEAD_ORBIT_R} r={PLAYHEAD_TOUCH_R} fill="transparent" />
            <circle
              ref={circleRef}
              cy={-PLAYHEAD_ORBIT_R}
              r={PLAYHEAD_R}
              className="playhead fill-primary"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
