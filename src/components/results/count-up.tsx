"use client";

import { useEffect, useRef, useState } from "react";

const DURATION_MS = 900;
/** Clear of the blur along the bottom edge, so nobody misses the count. */
const IN_VIEW_MARGIN = "0px 0px -80px 0px";

interface CountUpProps {
  value: number;
  /** Allows the count, which then runs once, when the number is in view. */
  run: boolean;
  delayMs?: number;
  className?: string;
}

/** Counts from zero to the value, slowing down as it lands. Screen readers only get the result. */
export function CountUp({ value, run, delayMs = 0, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(false);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setInView(true);
        observer.disconnect();
      },
      { rootMargin: IN_VIEW_MARGIN, threshold: 0.5 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!run || !inView) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startsAt = performance.now() + delayMs;
    let frame = requestAnimationFrame(function tick(now) {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - startsAt) / DURATION_MS));
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, run, inView, delayMs]);

  return (
    <span ref={ref} className={className}>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
