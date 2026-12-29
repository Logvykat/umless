"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleX, Download, Pause, Play, RotateCw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIdle } from "@/hooks/useIdle";
import type { AnalysisState } from "@/hooks/useSpeechAnalysis";
import type { Stopwatch } from "@/hooks/useStopwatch";
import { saveRecording } from "@/lib/save-recording";
import { cn } from "@/lib/utils";
import { DotPattern } from "@/components/landing/dot-pattern";
import { Footer } from "@/components/landing/footer";
import { Player } from "@/components/results/player";
import { Results } from "@/components/results/results";
import { TimerRing } from "./timer-ring";
import { VoiceField } from "./voice-field";

const CONTROLS_IDLE_MS = 4000;
const SWAP_MS = 350; // keep in sync with .stage-screen

/** Both actions throw the take away, so both pause first and ask. */
type PendingAction = "discard" | "restart";

const CONFIRM_COPY: Record<PendingAction, { prompt: string; action: string }> = {
  discard: { prompt: "Paused. Discard this take?", action: "Discard" },
  restart: { prompt: "Paused. Start over from zero?", action: "Start over" },
};

/** One calm line about what's going on, and why it's safe to wait for. */
const WHISPER_NOTE =
  "Whisper, an open speech model, runs right here in your browser. Your recording never leaves it.";

function describeAnalysis(state: AnalysisState, hasAudio: boolean) {
  if (!hasAudio) return { message: "Nothing was recorded this time." };
  switch (state.status) {
    case "loading":
      return {
        message: "Warming up the speech model…",
        progress: state.progress,
        note: `${WHISPER_NOTE} The first time takes longer: it's about 80 MB, once.`,
      };
    case "analysing":
      return {
        message: "Listening back to your take…",
        progress: state.progress,
        note: WHISPER_NOTE,
      };
    case "failed":
      return { message: "The analysis didn't work this time. Your take is still here." };
    default:
      // The results speak for themselves; only screen readers need telling.
      return { message: "Your results are ready.", quiet: true };
  }
}

interface RecordingStageProps {
  stopwatch: Stopwatch;
  /** Live mic loudness, 0–1. */
  getVoiceLevel: () => number;
  /** Object URL of the finished take, if there is audio to play. */
  takeUrl: string | null;
  ended: boolean;
  analysis: AnalysisState;
  onRetryAnalysis: () => void;
  /** True while the exit animation plays, just before unmount. */
  leaving: boolean;
  /** Blocks "Record another" while the mic is being re-acquired. */
  busy: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onRestart: () => void;
  onRecordAnother: () => void;
  onExit: () => void;
}

export function RecordingStage({
  stopwatch,
  getVoiceLevel,
  takeUrl,
  ended,
  analysis,
  onRetryAnalysis,
  leaving,
  busy,
  onPause,
  onResume,
  onStop,
  onRestart,
  onRecordAnother,
  onExit,
}: RecordingStageProps) {
  const stageRef = useRef<HTMLElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  // The first controls wait for the ring to arrive; later swaps are immediate.
  const [settled, setSettled] = useState(false);
  const live = !ended && !pending;
  const hasResults = ended && analysis.status === "done";

  const controlsHidden = useIdle(CONTROLS_IDLE_MS, live);
  const { getElapsedMs, getSpeed } = stopwatch;

  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);

  // While the take plays (or sits paused midway), the ring doubles as its progress.
  const getDisplayMs = useCallback(() => {
    const audio = audioRef.current;
    const midway = audio && !audio.ended && (!audio.paused || audio.currentTime > 0);
    return midway ? audio.currentTime * 1000 * getSpeed() : getElapsedMs();
  }, [getElapsedMs, getSpeed]);

  // A detached audio element keeps playing, so silence it on the way out.
  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, [takeUrl]);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => setPlaying(false));
    else audio.pause();
  };

  useEffect(() => {
    stageRef.current?.focus({ preventScroll: true });
  }, []);

  // The ring fades out first, then the results take its place.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [swapped, setSwapped] = useState(false);
  useEffect(() => {
    if (!hasResults) return;
    const timer = setTimeout(() => {
      setSwapped(true);
      scrollerRef.current?.focus({ preventScroll: true }); // so arrow keys scroll it
    }, SWAP_MS);
    return () => {
      clearTimeout(timer);
      setSwapped(false);
    };
  }, [hasResults]);
  const results = hasResults && swapped ? analysis.analysis : null;

  const ask = (action: PendingAction) => {
    onPause();
    setSettled(true);
    setPending(action);
  };

  const keepGoing = () => {
    setPending(null);
    onResume();
  };

  const confirm = () => {
    if (pending === "discard") return onExit();
    setPending(null);
    onRestart();
  };

  const recordAnother = () => {
    setPending(null); // the mic may have dropped while a confirmation was open
    audioRef.current?.pause();
    onRecordAnother();
  };

  const save = async () => {
    if (!takeUrl) return;
    setSaving(true);
    try {
      await saveRecording(takeUrl);
    } catch (error) {
      console.error("Couldn't save the recording:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape" || leaving) return;
    if (ended) onExit();
    else if (pending) keepGoing();
    else ask("discard");
  };

  return (
    <section
      ref={stageRef}
      tabIndex={-1}
      aria-label={ended ? "Session ended" : "Recording"}
      inert={leaving}
      onKeyDown={handleKeyDown}
      className={cn(
        "recording-stage fixed inset-0 z-40 overflow-hidden bg-background outline-none",
        leaving && "is-leaving",
      )}
    >
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-700",
          hasResults && "opacity-0",
        )}
      >
        <VoiceField getLevel={getVoiceLevel} active={live} originRef={ringRef} />
      </div>

      {ended && takeUrl && (
        <audio
          ref={audioRef}
          src={takeUrl}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      )}

      <div
        ref={scrollerRef}
        tabIndex={-1}
        className="absolute inset-0 overflow-x-hidden overflow-y-auto outline-none"
      >
        {!results && (
          <div className={cn("stage-screen", hasResults && "is-away")}>
            <div ref={ringRef} className="recording-stage-ring relative">
              <TimerRing getElapsedMs={getDisplayMs} />
            </div>

            <div className="relative -mt-5 flex min-h-32 w-full justify-center px-4">
              {live && (
                <div
                  key="live"
                  className={cn(
                    "control-group is-centered flex h-24 items-center gap-md",
                    !settled && "is-first",
                    controlsHidden && "is-hidden",
                  )}
                >
                  {/* Spans carry the reveal, so it never fights the buttons' own transitions. */}
                  <span>
                    <Button
                      variant="secondary"
                      size="icon-2xl"
                      className="hover-ring-secondary"
                      aria-label="Start over"
                      onClick={() => ask("restart")}
                    >
                      <RotateCw />
                    </Button>
                  </span>
                  <span>
                    <Button
                      size="icon-4xl"
                      className="hover-ring-primary"
                      aria-label="Stop recording"
                      onClick={onStop}
                    >
                      <Square />
                    </Button>
                  </span>
                  <span>
                    <Button
                      variant="secondary"
                      size="icon-2xl"
                      className="hover-ring-secondary"
                      aria-label="Discard recording"
                      onClick={() => ask("discard")}
                    >
                      <CircleX />
                    </Button>
                  </span>
                </div>
              )}

              {!ended && pending && (
                <ActionPanel key={pending} message={CONFIRM_COPY[pending].prompt}>
                  <Button size="2xl" autoFocus onClick={keepGoing}>
                    Keep going
                  </Button>
                  <Button variant="secondary" size="2xl" className="shadow-none" onClick={confirm}>
                    {CONFIRM_COPY[pending].action}
                  </Button>
                </ActionPanel>
              )}

              {ended && (
                <ActionPanel key="ended" {...describeAnalysis(analysis, takeUrl !== null)}>
                  {analysis.status === "failed" && (
                    <Button size="2xl" onClick={onRetryAnalysis}>
                      Try again
                    </Button>
                  )}
                  {takeUrl && (
                    <Button
                      variant={analysis.status === "failed" ? "secondary" : "default"}
                      size="2xl"
                      className={cn(analysis.status === "failed" && "shadow-none")}
                      autoFocus
                      onClick={togglePlayback}
                    >
                      {playing ? <Pause /> : <Play />}
                      {playing ? "Pause" : "Listen back"}
                    </Button>
                  )}
                  <Button
                    variant={takeUrl ? "secondary" : "default"}
                    size="2xl"
                    className={cn(takeUrl && "shadow-none")}
                    disabled={busy}
                    onClick={recordAnother}
                  >
                    Record another
                  </Button>
                  <Button variant="secondary" size="2xl" className="shadow-none" onClick={onExit}>
                    Back to home
                  </Button>
                </ActionPanel>
              )}
            </div>
          </div>
        )}

        {results && (
          <>
            <div className="relative px-6 pt-36 pb-24">
              <DotPattern fadeBottom className="results-dots" />
              <div className="relative">
                <p role="status" className="sr-only">
                  Your results are ready.
                </p>
                <Results analysis={results}>
                  <div className="flex flex-col gap-md md:flex-row md:items-center">
                    <Player
                      audioRef={audioRef}
                      playing={playing}
                      onToggle={togglePlayback}
                      durationSec={results.minutes * 60}
                      waveform={results.waveform}
                      speed={getSpeed()}
                    />
                    <div className="flex gap-md">
                      <Button
                        variant="secondary"
                        size="2xl"
                        className="h-16 flex-1 shadow-none"
                        aria-label="Save recording"
                        disabled={saving}
                        onClick={save}
                      >
                        <Download />
                        Save
                      </Button>
                      <Button
                        variant="secondary"
                        size="2xl"
                        className="h-16 flex-1 shadow-none"
                        disabled={busy}
                        onClick={recordAnother}
                      >
                        Record another
                      </Button>
                    </div>
                  </div>
                </Results>
                <div className="mt-16 flex justify-center">
                  <Button variant="secondary" size="2xl" className="shadow-none" onClick={onExit}>
                    Back to home
                  </Button>
                </div>
              </div>
            </div>
            <Footer />
          </>
        )}
      </div>
    </section>
  );
}

function ActionPanel({
  message,
  quiet = false,
  progress,
  note,
  children,
}: {
  message: string;
  /** Announced, but not shown. */
  quiet?: boolean;
  /** 0–1 */
  progress?: number;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="control-group relative flex flex-col items-center gap-md">
      <p
        role="status"
        className={cn(
          "text-center text-paragraph-regular text-muted-foreground",
          quiet && "sr-only",
        )}
      >
        {message}
        {progress !== undefined && (
          <span aria-hidden className="tabular-nums">
            {" "}
            {Math.round(progress * 100)}%
          </span>
        )}
      </p>
      <div className="flex flex-wrap justify-center gap-sm">{children}</div>
      {note && (
        <p className="absolute top-full mt-md w-full max-w-[440px] pb-6 text-center text-paragraph-small text-balance text-muted-foreground">
          {note}
        </p>
      )}
    </div>
  );
}
