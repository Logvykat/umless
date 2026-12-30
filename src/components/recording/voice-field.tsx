"use client";

import { useEffect, useRef } from "react";
import { isDark } from "@/lib/theme";

// Same grid as the landing page's DotPattern: 4px diamonds, 20px apart.
const PITCH = 20;
const OFFSET_X = 12;
const HALF_DIAGONAL = 2.83;

// Opacity only: dots never move or change size.
const REST_ALPHA = 0.05; // barely there, so the screen isn't empty in silence
const VOICE_ALPHA = 0.36; // added to a dot at full loudness
const LOUDNESS_CURVE = 1.5; // above 1 widens the gap between quiet and loud speech

// The voice surfaces in soft patches of a slowly drifting noise field. Louder
// speech widens the patches; quiet speech only touches their peaks.
const PATCH_PX = 210;
const DRIFT_PER_SEC = 0.22;

// Patches near the ring react first, but unevenly, so no circle is ever visible.
const TRAVEL_PX_PER_SEC = 1100;
const UNEVEN_DELAY_MS = 420;

// The clearing around the ring. Dots thin out one by one along an uneven edge,
// so it reads as part of the pattern rather than a circle cut out of it.
const RING_EDGE = 0.8; // closest a dot may get, as a share of half the ring box
const LABEL_EDGE = 1.02; // same, on the side that carries the milestone labels
const LABELS_FROM_DEG = 254; // 5m; the labels run clockwise from here to 7m at 360
const LABELS_FEATHER_DEG = 28;
const EDGE_UNEVEN_PX = 50; // how far the edge wanders outward
const EDGE_FADE_PX = 250;

// Fast enough to follow syllables, slow enough on the way down not to flicker.
const ATTACK_MS = 90;
const RELEASE_MS = 420;

const HISTORY_STEP_MS = 16;
const HISTORY_STEPS = 160; // ~2.5s: enough for the longest delay

/** Stable pseudo-random 0–1 for a lattice point. */
function hash(x: number, y: number, z: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Smooth 3D value noise, 0–1. The third axis is time. */
function noise(x: number, y: number, z: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = ease(x - xi);
  const v = ease(y - yi);
  const layer = (k: number) =>
    mix(
      mix(hash(xi, yi, k), hash(xi + 1, yi, k), u),
      mix(hash(xi, yi + 1, k), hash(xi + 1, yi + 1, k), u),
      v
    );
  return mix(layer(zi), layer(zi + 1), ease(z - zi));
}

/**
 * How present a dot is, 0–1, given its offset from the ring centre. Constant over
 * time, so the resting field stays still.
 */
function presence(dx: number, dy: number, half: number) {
  const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 450) % 360; // clockwise from 12
  const fromLabels =
    deg >= LABELS_FROM_DEG ? 0 : Math.min(deg, LABELS_FROM_DEG - deg);
  const labels = ease(clamp(1 - fromLabels / LABELS_FEATHER_DEG));
  const edge = half * mix(RING_EDGE, LABEL_EDGE, labels);

  const past = Math.hypot(dx, dy) - edge;
  if (past <= 0) return 0;

  const wander = ease(noise(dx / 95 + 300, dy / 95 + 300, 0)) * EDGE_UNEVEN_PX;
  const fade = clamp((past - wander) / EDGE_FADE_PX);
  const thinning = hash(Math.round(dx), Math.round(dy), 3); // each dot gives up at its own point
  return ease(clamp(fade * 1.6 - thinning * 0.6));
}

interface VoiceFieldProps {
  /** Loudness, 0–1. Must be referentially stable. */
  getLevel: () => number;
  /** When false the field settles back to rest. */
  active: boolean;
  /** The ring to keep clear of dots; the voice loosely spreads from it. */
  originRef: React.RefObject<HTMLElement | null>;
}

export function VoiceField({ getLevel, active, originRef }: VoiceFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const history = new Float32Array(HISTORY_STEPS); // [0] is the newest
    let level = 0;
    let last = performance.now();
    let pendingMs = 0;
    let drawnKey = "";
    let frame = 0;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(now - last, 100); // don't fast-forward after a hidden tab
      last = now;

      // A canvas ignores an invalid opacity and paints solid dots, so never let one in.
      const target = (activeRef.current && !reduceMotion.matches && getLevel()) || 0;
      level += (target - level) * (1 - Math.exp(-dt / (target > level ? ATTACK_MS : RELEASE_MS)));

      pendingMs += dt;
      const steps = Math.floor(pendingMs / HISTORY_STEP_MS);
      pendingMs -= steps * HISTORY_STEP_MS;
      if (steps > 0) {
        history.copyWithin(steps, 0);
        history.fill(level, 0, steps);
      }

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const dpr = window.devicePixelRatio;
      const box = canvas.getBoundingClientRect();
      const ring = originRef.current?.getBoundingClientRect();
      const cx = ring ? ring.left + ring.width / 2 - box.left : width / 2;
      const cy = ring ? ring.top + ring.height / 2 - box.top : height / 2;
      const half = (originRef.current?.offsetWidth ?? 440) / 2;

      // At rest nothing changes, so skip painting altogether.
      const quiet = history.every((v) => v < 0.004);
      const key = quiet ? [width, height, dpr, cx, cy, half, isDark()].join() : "";
      if (quiet && key === drawnKey) return;
      drawnKey = key;

      const w = Math.round(width * dpr);
      const h = Math.round(height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = getComputedStyle(canvas).color;

      const time = now / 1000;
      for (let y = 0; y <= height + PITCH; y += PITCH) {
        for (let x = OFFSET_X; x <= width + PITCH; x += PITCH) {
          const present = presence(x - cx, y - cy, half);
          if (present === 0) continue;

          const reach = Math.max(0, Math.hypot(x - cx, y - cy) - half);
          let voice = 0;
          if (!quiet) {
            const nx = x / PATCH_PX;
            const ny = y / PATCH_PX;
            const patch =
              0.7 * noise(nx, ny, time * DRIFT_PER_SEC) +
              0.3 * noise(nx * 2.3 + 40, ny * 2.3, time * DRIFT_PER_SEC * 1.6);

            const delayMs =
              (reach / TRAVEL_PX_PER_SEC) * 1000 + noise(nx + 90, ny, 0) * UNEVEN_DELAY_MS;
            const step = Math.min(HISTORY_STEPS - 1, Math.floor(delayMs / HISTORY_STEP_MS));
            const heard = history[step] ** LOUDNESS_CURVE;

            // Each dot also shimmers on its own, like on the landing page.
            const seed = hash(x, y, 7);
            const shimmer = 0.6 + 0.4 * Math.sin(time * (1.5 + seed * 2) + seed * 40);

            // A narrow band keeps the gaps between patches quiet even in loud speech.
            voice = heard * ease(clamp((patch + heard * 0.4 - 0.62) / 0.26)) * shimmer;
          }

          ctx.globalAlpha = present * (REST_ALPHA + VOICE_ALPHA * voice);
          ctx.beginPath();
          ctx.moveTo(x, y - HALF_DIAGONAL);
          ctx.lineTo(x + HALF_DIAGONAL, y);
          ctx.lineTo(x, y + HALF_DIAGONAL);
          ctx.lineTo(x - HALF_DIAGONAL, y);
          ctx.fill();
        }
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [getLevel, originRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full text-foreground"
    />
  );
}
