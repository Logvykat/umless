/**
 * Ring geometry. Radii, corners and gaps come from Figma (`.Timer Progress`,
 * View 2 – Desktop). Angles are degrees clockwise from 12 o'clock; the origin is
 * the ring centre.
 *
 * Segment lengths are proportional to time, so the edge moves at one constant
 * speed. Figma drew the two milestone minutes longer; code is the reference here.
 */
export const VIEW_SIZE = 440; // room for the labels around the 328px ring
const OUTER_R = 164;
const INNER_R = 110.5;
const CORNER_R = 12;

/** Middle of the band the dither fills, where the playhead travels. */
export const BAND_R = (OUTER_R + INNER_R) / 2;
export const BAND_WIDTH = OUTER_R - INNER_R;

const DOT_ARC_R = 185;
const LABEL_R = 210;
const ARC_DOT_COUNT = 32; // same ~3.2° pitch as Figma, on the shorter arc; even, so one lands on 6m

const GAP_DEG = 3;
const TOTAL_SEC = 420;
const DEG_PER_SEC = (360 - 3 * GAP_DEG) / TOTAL_SEC;

export const ZONES = [
  { label: "5m", fromSec: 0, toSec: 300 },
  { label: "6m", fromSec: 300, toSec: 360 },
  { label: "7m", fromSec: 360, toSec: TOTAL_SEC },
].map((zone, i) => {
  const offset = (i + 0.5) * GAP_DEG;
  return {
    ...zone,
    start: offset + zone.fromSec * DEG_PER_SEC,
    end: offset + zone.toSec * DEG_PER_SEC,
  };
});

// 2px dots on a 4px grid, as in Figma's `Dither`.
const DITHER_PITCH = 4;
const DITHER_DOT_R = 1;
/** Dots grow from 0 to full size across this many degrees behind the edge. */
const EDGE_DEG = 7;
const DOT_ALPHA = 0.8;
/** During playback, dots the playhead hasn't reached yet. */
const UPCOMING_ALPHA = 0.3;

const round = (n: number) => Math.round(n * 1000) / 1000; // stable SSR/client markup

export function polar(r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: round(r * Math.cos(rad)), y: round(r * Math.sin(rad)) };
}

function sectorPath(start: number, end: number) {
  const outer = ((CORNER_R / (OUTER_R - CORNER_R)) * 180) / Math.PI;
  const inner = ((CORNER_R / (INNER_R + CORNER_R)) * 180) / Math.PI;
  const large = (span: number) => (span > 180 ? 1 : 0);
  const p = (r: number, deg: number) => {
    const { x, y } = polar(r, deg);
    return `${x} ${y}`;
  };
  const corner = `A ${CORNER_R} ${CORNER_R} 0 0 1`;
  return [
    `M ${p(OUTER_R - CORNER_R, start)}`,
    `${corner} ${p(OUTER_R, start + outer)}`,
    `A ${OUTER_R} ${OUTER_R} 0 ${large(end - start - 2 * outer)} 1 ${p(OUTER_R, end - outer)}`,
    `${corner} ${p(OUTER_R - CORNER_R, end)}`,
    `L ${p(INNER_R + CORNER_R, end)}`,
    `${corner} ${p(INNER_R, end - inner)}`,
    `A ${INNER_R} ${INNER_R} 0 ${large(end - start - 2 * inner)} 0 ${p(INNER_R, start + inner)}`,
    `${corner} ${p(INNER_R + CORNER_R, start)}`,
    "Z",
  ].join(" ");
}

export const SEGMENT_PATHS = ZONES.map((z) => sectorPath(z.start, z.end));

/** Milestone dot + label sit in the gap that closes each zone. */
export const MILESTONES = ZONES.map((zone, i) => {
  const next = ZONES[i + 1]?.start ?? 360 + ZONES[0].start;
  const angle = (zone.end + next) / 2;
  return {
    label: zone.label,
    atSec: zone.toSec,
    angle: round(angle),
    dot: polar(DOT_ARC_R, angle),
    text: polar(LABEL_R, angle),
  };
});

/** Small dots between the 5m and 7m milestones, skipping the milestones themselves. */
export const ARC_DOTS = (() => {
  const from = MILESTONES[0].angle;
  const to = MILESTONES[2].angle;
  return Array.from({ length: ARC_DOT_COUNT - 1 }, (_, i) => {
    return from + ((to - from) * (i + 1)) / ARC_DOT_COUNT;
  })
    .filter((deg) => Math.abs(deg - MILESTONES[1].angle) > 2)
    .map((deg) => ({ deg, ...polar(DOT_ARC_R, deg) }));
})();

/** Leading-edge angle for an elapsed time. Runs past the last zone so its dots finish growing. */
export function sweepAngle(sec: number) {
  if (sec <= 0) return 0;
  const zone = ZONES.find((z) => sec < z.toSec);
  if (!zone) return ZONES[2].end + EDGE_DEG;
  return zone.start + (sec - zone.fromSec) * DEG_PER_SEC;
}

/** Like `sweepAngle`, but always on a segment. */
export function clampedAngle(sec: number) {
  return Math.min(Math.max(sweepAngle(sec), ZONES[0].start), ZONES[2].end);
}

/** The time a point on the ring stands for. Gaps count as the end of their segment. */
export function timeAtAngle(deg: number) {
  const zone = ZONES.find((z, i) => deg < (ZONES[i + 1]?.start ?? Infinity)) ?? ZONES[2];
  return Math.min(Math.max(zone.fromSec + (deg - zone.start) / DEG_PER_SEC, 0), zone.toSec);
}

export function bandArc(start: number, end: number) {
  const from = polar(BAND_R, start);
  const to = polar(BAND_R, end);
  return `M ${from.x} ${from.y} A ${BAND_R} ${BAND_R} 0 ${end - start > 180 ? 1 : 0} 1 ${to.x} ${to.y}`;
}

const DITHER = (() => {
  const dots: { x: number; y: number; deg: number }[] = [];
  const half = Math.ceil(OUTER_R / DITHER_PITCH) * DITHER_PITCH;
  for (let y = -half + DITHER_PITCH / 2; y < half; y += DITHER_PITCH) {
    for (let x = -half + DITHER_PITCH / 2; x < half; x += DITHER_PITCH) {
      const r = Math.hypot(x, y);
      if (r < INNER_R - 2 || r > OUTER_R + 2) continue;
      dots.push({ x, y, deg: ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360 });
    }
  }
  return dots.sort((a, b) => a.deg - b.deg);
})();

/**
 * Paints the dithered progress. The dot grid never moves: dots pop in as the
 * edge passes, so the pattern doesn't shimmer and no dot is sliced mid-shape.
 */
export function drawProgress(
  ctx: CanvasRenderingContext2D,
  sweep: number,
  color: string,
  segments: Path2D,
  /** Angle of the playhead while the take plays; dots after it are fainter. */
  played = Infinity
) {
  const { width } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, width);
  if (sweep <= 0.01) return;

  const scale = width / VIEW_SIZE;
  ctx.setTransform(scale, 0, 0, scale, width / 2, width / 2);
  ctx.save();
  ctx.clip(segments);
  ctx.fillStyle = color;

  ctx.globalAlpha = DOT_ALPHA;
  ctx.beginPath();
  let upcoming = false;
  for (const dot of DITHER) {
    if (dot.deg >= sweep) break;
    if (!upcoming && dot.deg > played) {
      upcoming = true;
      ctx.fill();
      ctx.globalAlpha = UPCOMING_ALPHA;
      ctx.beginPath();
    }
    const t = Math.min(1, (sweep - dot.deg) / EDGE_DEG);
    const r = DITHER_DOT_R * (1 - (1 - t) ** 2);
    ctx.moveTo(dot.x + r, dot.y);
    ctx.arc(dot.x, dot.y, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}
