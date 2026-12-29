"use client";

import { useCallback, useMemo, useRef } from "react";

/** Dev only: `/?speed=60` runs a minute per second, to review milestones quickly. */
function readSpeed() {
  if (process.env.NODE_ENV === "production") return 1;
  const speed = Number(new URLSearchParams(window.location.search).get("speed"));
  return speed > 0 ? speed : 1;
}

/**
 * Timestamp-based stopwatch. Elapsed time is always derived from the clock,
 * never counted in ticks, so background-tab throttling can't make it drift.
 */
export function useStopwatch() {
  const bankedRef = useRef(0); // ms accumulated before the current run
  const startedAtRef = useRef<number | null>(null);
  const speedRef = useRef(1);

  const getElapsedMs = useCallback(() => {
    const live =
      startedAtRef.current === null
        ? 0
        : (performance.now() - startedAtRef.current) * speedRef.current;
    return bankedRef.current + live;
  }, []);

  /** 1 in production. Lets playback of a sped-up take line up with the ring. */
  const getSpeed = useCallback(() => speedRef.current, []);

  const pause = useCallback(() => {
    bankedRef.current = getElapsedMs();
    startedAtRef.current = null;
  }, [getElapsedMs]);

  const resume = useCallback(() => {
    if (startedAtRef.current === null) startedAtRef.current = performance.now();
  }, []);

  const restart = useCallback(() => {
    speedRef.current = readSpeed();
    bankedRef.current = 0;
    startedAtRef.current = performance.now();
  }, []);

  return useMemo(
    () => ({ getElapsedMs, getSpeed, pause, resume, restart }),
    [getElapsedMs, getSpeed, pause, resume, restart]
  );
}

export type Stopwatch = ReturnType<typeof useStopwatch>;
