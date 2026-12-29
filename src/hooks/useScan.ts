"use client";

import { useCallback, useEffect, useRef } from "react";
import type { AnalysisState } from "./useSpeechAnalysis";

/** Between two updates the scan creeps on, but never quite reaches the next one. */
const CREEP_MS = 4000;
const CREEP_SHARE = 0.9;
const FOLLOW_MS = 220;

/**
 * How much of the take has been listened to, 0-1, eased for display. It rewinds from
 * the end when listening starts, and runs to the end once the results are in.
 */
export function useScan(state: AnalysisState) {
  const targetRef = useRef({ from: 1, step: 0, since: 0 });
  const shownRef = useRef({ value: 1, at: 0 });

  useEffect(() => {
    targetRef.current =
      state.status === "analysing"
        ? { from: state.progress, step: state.step, since: performance.now() }
        : { from: 1, step: 0, since: 0 };
  }, [state]);

  return useCallback(() => {
    const now = performance.now();
    const { from, step, since } = targetRef.current;
    const target = from + step * CREEP_SHARE * (1 - Math.exp(-(now - since) / CREEP_MS));
    const shown = shownRef.current;
    const elapsed = Math.min(now - shown.at, 100);
    shown.value += (target - shown.value) * (1 - Math.exp(-elapsed / FOLLOW_MS));
    if (Math.abs(target - shown.value) < 0.002) shown.value = target;
    shown.at = now;
    return shown.value;
  }, []);
}
