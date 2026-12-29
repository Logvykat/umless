"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CircleX, Download, Pause, Play, RotateCw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIdle } from "@/hooks/useIdle";
import { useScan } from "@/hooks/useScan";
import type { AnalysisState } from "@/hooks/useSpeechAnalysis";
import type { Stopwatch } from "@/hooks/useStopwatch";
import { saveRecording } from "@/lib/save-recording";
import { cn } from "@/lib/utils";
import { BottomBlur } from "@/components/landing/bottom-blur";
import { Footer } from "@/components/landing/footer";
import { RingPlayback } from "@/components/results/ring-playback";
import { Results, ResultsIntro } from "@/components/results/results";
import { TimerRing } from "./timer-ring";
import { VoiceField } from "./voice-field";

const CONTROLS_IDLE_MS = 4000;
const FINISH_MS = 750; // lets the ring run to the end of the take first
const MOVE_MS = 900;
/** A short wait needs no buttons; a long one shouldn't feel like a trap. */
const LONG_WAIT_MS = 6000;

/** Both actions throw the take away, so both pause first and ask. */
type PendingAction = "discard" | "restart";

const CONFIRM_COPY: Record<PendingAction, { prompt: string; action: string }> = {
  discard: { prompt: "Paused. Discard this take?", action: "Discard" },
  restart: { prompt: "Paused. Start over from zero?", action: "Start over" },
};

function describeAnalysis(state: AnalysisState, hasAudio: boolean) {
  if (!hasAudio) return { message: "Nothing was recorded this time." };
  switch (state.status) {
    case "loading":
      return {
        message: "Warming up the speech model…",
        progress: state.progress,
      };
    case "analysing":
      return {
        message: "Listening back to your take…",
      };
    case "failed":
      return { message: "The analysis didn't work this time. Your take is still here." };
    case "done":
      return { message: "Listening back to your take…" };
    default:
      // The results speak for themselves; only screen readers need telling.
      return { message: "Your results are ready.", quiet: true };
  }
}

export interface RecordingStageHandle {
  /** Leaves the stage, asking first if a recording would be lost midway. */
  requestExit: () => void;
}

interface RecordingStageProps {
  ref?: React.Ref<RecordingStageHandle>;
  stopwatch: Stopwatch;
  /** Live mic loudness, 0–1. */
  getVoiceLevel: () => number;
  /** The finished take's loudness, replayed while it is being analysed. */
  getReplayLevel: () => number;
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
  ref,
  stopwatch,
  getVoiceLevel,
  getReplayLevel,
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
  const waiting = ended && (analysis.status === "loading" || analysis.status === "analysing");
  const [longWait, setLongWait] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setLongWait(true), LONG_WAIT_MS);
    return () => {
      clearTimeout(timer);
      setLongWait(false);
    };
  }, [waiting]);

  const controlsHidden = useIdle(CONTROLS_IDLE_MS, live);
  const { getElapsedMs, getSpeed } = stopwatch;

  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);

  // While the take plays (or sits paused midway), the ring doubles as its progress.
  // While Umless listens, it shows how far into the take it has got.
  const getScan = useScan(analysis);
  const getDisplayMs = useCallback(() => {
    const audio = audioRef.current;
    const midway = audio && !audio.ended && (!audio.paused || audio.currentTime > 0);
    return midway
      ? audio.currentTime * 1000 * getSpeed()
      : getElapsedMs() * (ended ? getScan() : 1);
  }, [getElapsedMs, getSpeed, getScan, ended]);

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
  }, [ended]);

  // The ring finishes its lap, then glides to its place beside the results.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [swapped, setSwapped] = useState(false);
  const ringFromRef = useRef<DOMRect | null>(null);
  const rememberRing = () => {
    ringFromRef.current = ringRef.current?.getBoundingClientRect() ?? null;
  };
  useEffect(() => {
    if (!hasResults) return;
    const swap = setTimeout(() => {
      rememberRing();
      setSwapped(true);
      scrollerRef.current?.focus({ preventScroll: true }); // so arrow keys scroll it
    }, FINISH_MS);
    return () => {
      clearTimeout(swap);
      setSwapped(false);
    };
  }, [hasResults]);
  const results = hasResults && swapped ? analysis.analysis : null;

  // One ring, two layouts: start it where it was and let it travel (FLIP).
  useLayoutEffect(() => {
    const ring = ringRef.current;
    const from = ringFromRef.current;
    ringFromRef.current = null;
    if (!ring || !from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = ring.getBoundingClientRect();
    ring.animate(
      [
        {
          transformOrigin: "0 0",
          transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`,
        },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration: MOVE_MS, easing: "cubic-bezier(0.65, 0, 0.15, 1)" },
    );
  }, [results]);

  // Playback in the results: the recorded dots stay, a playhead moves through them.
  const durationSec = results ? results.minutes * 60 : 0;
  const waveform = results?.waveform;
  const getPosition = useCallback(() => {
    const audio = audioRef.current;
    const started = audio && !audio.ended && (!audio.paused || audio.currentTime > 0);
    return started ? Math.min(audio.currentTime, durationSec) : null;
  }, [durationSec]);
  const getPlayedMs = useCallback(() => {
    const position = getPosition();
    return position === null ? null : position * 1000 * getSpeed();
  }, [getPosition, getSpeed]);
  const getPlaybackLevel = useCallback(() => {
    if (!waveform) return 0;
    return waveform[Math.floor(((getPosition() ?? 0) / durationSec) * waveform.length)] ?? 0;
  }, [getPosition, durationSec, waveform]);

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
    rememberRing();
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

  const requestExit = () => {
    if (leaving) return;
    if (ended) onExit();
    else if (!pending) ask("discard");
  };
  useImperativeHandle(ref, () => ({ requestExit }));

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape" || leaving) return;
    if (pending && !ended) keepGoing();
    else requestExit();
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
        <div className={cn("stage-dots absolute inset-x-0 top-0", results && "is-fading")}>
          <VoiceField
            getLevel={results ? getPlaybackLevel : ended ? getReplayLevel : getVoiceLevel}
            active={live || waiting || (results !== null && playing)}
            originRef={ringRef}
          />
        </div>

        <div className={cn("relative", results && "px-6 pb-24")}>
          <div className={results ? "results-hero" : "stage-screen"}>
            <div ref={ringRef} className="recording-stage-ring relative shrink-0">
              <TimerRing
                getElapsedMs={results ? getElapsedMs : getDisplayMs}
                getPlayedMs={results ? getPlayedMs : undefined}
                raised={results !== null && takeUrl !== null}
              />
              {results && takeUrl && (
                <RingPlayback
                  audioRef={audioRef}
                  playing={playing}
                  onToggle={togglePlayback}
                  durationSec={durationSec}
                  getPosition={getPosition}
                  getLevel={getPlaybackLevel}
                  speed={getSpeed()}
                />
              )}
            </div>

            {results && (
              <ResultsIntro seconds={durationSec * getSpeed()}>
                <Button
                  variant="secondary"
                  size="2xl"
                  className="shadow-none"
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
                  className="shadow-none"
                  disabled={busy}
                  onClick={recordAnother}
                >
                  Record another
                </Button>
              </ResultsIntro>
            )}

            {!results && (
              <div
                className={cn(
                  "relative -mt-5 flex min-h-32 w-full justify-center px-4 transition-opacity duration-500",
                  hasResults && "opacity-0",
                )}
              >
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
                    <Button
                      variant="secondary"
                      size="2xl"
                      className="shadow-none"
                      onClick={confirm}
                    >
                      {CONFIRM_COPY[pending].action}
                    </Button>
                  </ActionPanel>
                )}

                {ended && (
                  <ActionPanel
                    key="ended"
                    hideActions={hasResults || (waiting && !longWait)}
                    {...describeAnalysis(analysis, takeUrl !== null)}
                  >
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
                    {!waiting && (
                      <Button
                        variant="secondary"
                        size="2xl"
                        className="shadow-none"
                        onClick={onExit}
                      >
                        Back to home
                      </Button>
                    )}
                  </ActionPanel>
                )}
              </div>
            )}
          </div>

          {results && (
            <>
              <p role="status" className="sr-only">
                Your results are ready.
              </p>
              <Results analysis={results} />
              <div className="mx-auto mt-16 flex max-w-[1100px] justify-center md:justify-start">
                <Button variant="secondary" size="2xl" className="shadow-none" onClick={onExit}>
                  Back to home
                </Button>
              </div>
            </>
          )}
        </div>
        {results && <Footer />}
      </div>
      {results && <BottomBlur className="absolute" />}
    </section>
  );
}

function ActionPanel({
  message,
  quiet = false,
  progress,
  hideActions = false,
  children,
}: {
  message: string;
  /** Announced, but not shown. */
  quiet?: boolean;
  /** 0–1 */
  progress?: number;
  hideActions?: boolean;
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
      {!hideActions && <div className="flex flex-wrap justify-center gap-sm">{children}</div>}
    </div>
  );
}
