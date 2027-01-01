"use client";

import { useCallback, useEffect, useRef } from "react";
import type { AnalysisState } from "./useSpeechAnalysis";

/** Between two updates the line creeps on, but never quite reaches the next one. */
const CREEP_MS = 4000;
const CREEP_SHARE = 0.9;
const FOLLOW_MS = 220;
/** Part of the line given to the speech model, if it still has to load. */
const LOADING_SHARE = 0.3;

/**
 * How far the analysis is, 0-1, eased for display. Loading the model and listening
 * share one line, so it never fills up twice.
 */
export function useAnalysisProgress(state: AnalysisState) {
  const targetRef = useRef({ from: 0, step: 0, since: 0 });
  const shownRef = useRef({ value: 0, at: 0 });
  const offsetRef = useRef(0);

  useEffect(() => {
    const since = performance.now();
    if (state.status === "loading") {
      offsetRef.current = LOADING_SHARE;
      targetRef.current = { from: state.progress * LOADING_SHARE, step: 0, since };
    } else if (state.status === "analysing") {
      const rest = 1 - offsetRef.current;
      targetRef.current = {
        from: offsetRef.current + state.progress * rest,
        step: state.step * rest,
        since,
      };
    } else if (state.status === "done") {
      targetRef.current = { from: 1, step: 0, since };
    } else {
      offsetRef.current = 0;
      targetRef.current = { from: 0, step: 0, since };
      shownRef.current.value = 0;
    }
  }, [state]);

  return useCallback(() => {
    const now = performance.now();
    const { from, step, since } = targetRef.current;
    const target = from + step * CREEP_SHARE * (1 - Math.exp(-(now - since) / CREEP_MS));
    const shown = shownRef.current;
    const elapsed = Math.min(now - shown.at, 100);
    shown.value += (target - shown.value) * (1 - Math.exp(-elapsed / FOLLOW_MS));
    shown.at = now;
    return shown.value;
  }, []);
}
