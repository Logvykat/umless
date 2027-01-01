"use client";

import { useEffect, useRef, useState } from "react";
import { useAnalysisProgress } from "@/hooks/useAnalysisProgress";
import type { AnalysisState } from "@/hooks/useSpeechAnalysis";

/** About when attention drifts, so a longer wait gets a word of explanation. */
const LONG_WAIT_MS = 10_000;

/** A plain line that fills up. The ring stays still meanwhile: it shows the take, not the wait. */
export function AnalysisProgress({ state }: { state: AnalysisState }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const getProgress = useAnalysisProgress(state);

  const [longWait, setLongWait] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLongWait(true), LONG_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  // Only blame the first time if the model really had to load during this wait.
  const [hadToLoad, setHadToLoad] = useState(false);
  if (state.status === "loading" && !hadToLoad) setHadToLoad(true);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const progress = getProgress();
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${progress})`;
      trackRef.current?.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [getProgress]);

  return (
    <>
      <div
        ref={trackRef}
        role="progressbar"
        aria-label="Analysing your speech"
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1 w-60 overflow-hidden rounded-full bg-timer-track"
      >
        <div
          ref={fillRef}
          className="size-full origin-left bg-primary"
          style={{ transform: "scaleX(0)" }}
        />
      </div>
      {longWait && state.status !== "done" && (
        <p
          role="status"
          className="stage-note text-center text-paragraph-small text-muted-foreground animate-in fade-in duration-500"
        >
          {hadToLoad
            ? "The first time takes a little longer"
            : "You can listen back while you wait"}
        </p>
      )}
    </>
  );
}
