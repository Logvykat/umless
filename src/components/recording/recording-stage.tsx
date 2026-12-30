"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  CircleX,
  Download,
  Pause,
  Play,
  RotateCw,
  Square,
  type LucideIcon,
} from "lucide-react";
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
import { Results } from "@/components/results/results";
import { TimerRing } from "./timer-ring";
import { VoiceField } from "./voice-field";

const CONTROLS_IDLE_MS = 4000;
const FINISH_MS = 750; // lets the ring run to the end of the take first
const MOVE_MS = 900;
/** The stop button becomes the play button, so a double click must not start playback. */
const DOUBLE_CLICK_MS = 500;

/** Each throws the take away, so each asks first. `replace` is for a finished take. */
type PendingAction = "discard" | "restart" | "replace";

const CONFIRM_COPY: Record<PendingAction, { prompt: string; keep: string; action: string }> = {
  discard: { prompt: "Paused. Discard this take?", keep: "Keep going", action: "Discard" },
  restart: { prompt: "Paused. Start over from zero?", keep: "Keep going", action: "Start over" },
  replace: {
    prompt: "This take isn't saved. Start over?",
    keep: "Keep it",
    action: "Start over",
  },
};

function describeAnalysis(state: AnalysisState, hasAudio: boolean) {
  if (!hasAudio) return "Nothing was recorded this time.";
  if (state.status === "loading") return "Warming up the speech model…";
  if (state.status === "failed") return "The analysis didn't work this time.";
  return "Listening back to your take…";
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
  /** The finished take's loudness at a share (0–1) of its length. */
  getTakeLevel: (share: number) => number;
  /** Object URL of the finished take, if there is audio to play. */
  takeUrl: string | null;
  ended: boolean;
  analysis: AnalysisState;
  onRetryAnalysis: () => void;
  /** True while the exit animation plays, just before unmount. */
  leaving: boolean;
  /** Blocks a new take while the mic is being re-acquired. */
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
  getTakeLevel,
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
  // A question asked midway is moot if the take ends meanwhile, e.g. when the mic drops.
  const confirming = pending !== null && (pending === "replace") === ended ? pending : null;
  const hasResults = ended && analysis.status === "done";
  const waiting = ended && (analysis.status === "loading" || analysis.status === "analysing");
  const controlsHidden = useIdle(CONTROLS_IDLE_MS, live);
  const { getElapsedMs, getSpeed } = stopwatch;

  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedUrl, setSavedUrl] = useState<string | null>(null);

  // While Umless listens, the ring shows how far into the take it has got.
  const getScan = useScan(analysis);
  const getDisplayMs = useCallback(
    () => getElapsedMs() * (ended ? getScan() : 1),
    [getElapsedMs, getScan, ended],
  );

  // A detached audio element keeps playing, so silence it on the way out.
  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, [takeUrl]);

  const endedAtRef = useRef(0);
  useEffect(() => {
    if (ended) endedAtRef.current = performance.now();
  }, [ended]);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio || performance.now() - endedAtRef.current < DOUBLE_CLICK_MS) return;
    if (audio.paused) audio.play().catch(() => setPlaying(false));
    else audio.pause();
  };

  useEffect(() => {
    stageRef.current?.focus({ preventScroll: true });
  }, [ended]);

  // The ring finishes its lap, then moves up with its controls to make room.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [swapped, setSwapped] = useState(false);
  const controlsRef = useRef<HTMLDivElement>(null);
  const layoutFromRef = useRef<{ ring: DOMRect; controls: DOMRect } | null>(null);
  const rememberLayout = () => {
    if (!ringRef.current || !controlsRef.current) return;
    layoutFromRef.current = {
      ring: ringRef.current.getBoundingClientRect(),
      controls: controlsRef.current.getBoundingClientRect(),
    };
  };
  useEffect(() => {
    if (!hasResults) return;
    const swap = setTimeout(() => {
      rememberLayout();
      setSwapped(true);
      scrollerRef.current?.focus({ preventScroll: true }); // so arrow keys scroll it
    }, FINISH_MS);
    return () => {
      clearTimeout(swap);
      setSwapped(false);
    };
  }, [hasResults]);
  const results = hasResults && swapped ? analysis.analysis : null;

  // One ring, two layouts: start things where they were and let them travel (FLIP).
  useLayoutEffect(() => {
    const from = layoutFromRef.current;
    layoutFromRef.current = null;
    if (!from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (element: HTMLElement | null, start: DOMRect, scales: boolean) => {
      if (!element) return;
      const end = element.getBoundingClientRect();
      const x = start.left + start.width / 2 - (end.left + end.width / 2);
      const scale = scales ? ` scale(${start.width / end.width})` : "";
      element.animate(
        [
          {
            transformOrigin: "50% 0",
            transform: `translate(${x}px, ${start.top - end.top}px)${scale}`,
          },
          { transformOrigin: "50% 0", transform: "none" },
        ],
        { duration: MOVE_MS, easing: "cubic-bezier(0.65, 0, 0.15, 1)" },
      );
    };
    move(ringRef.current, from.ring, true);
    move(controlsRef.current, from.controls, false);
  }, [results]);

  // Playback: the recorded dots stay, a small circle inside the ring marks the position.
  const getDuration = useCallback(
    () => getElapsedMs() / 1000 / getSpeed(),
    [getElapsedMs, getSpeed],
  );
  const getPosition = useCallback(() => {
    const audio = audioRef.current;
    const started = audio && !audio.ended && (!audio.paused || audio.currentTime > 0);
    return started ? Math.min(audio.currentTime, getDuration()) : null;
  }, [getDuration]);
  const getPlayedMs = useCallback(() => {
    const position = getPosition();
    return position === null ? null : position * 1000 * getSpeed();
  }, [getPosition, getSpeed]);
  const getPlaybackLevel = useCallback(
    () => getTakeLevel((getPosition() ?? 0) / getDuration()),
    [getPosition, getDuration, getTakeLevel],
  );
  const canPlay = ended && takeUrl !== null;

  const ask = (action: PendingAction) => {
    if (ended) audioRef.current?.pause();
    else onPause();
    setSettled(true);
    setPending(action);
  };

  const keepGoing = () => {
    setPending(null);
    if (!ended) onResume();
  };

  const confirm = () => {
    if (pending === "discard") return onExit();
    if (pending === "replace") return recordAnother();
    setPending(null);
    onRestart();
  };

  const recordAnother = () => {
    setPending(null); // the mic may have dropped while a confirmation was open
    audioRef.current?.pause();
    rememberLayout();
    onRecordAnother();
  };

  const startOver = () => {
    if (!ended) ask("restart");
    else if (takeUrl && savedUrl !== takeUrl) ask("replace");
    else recordAnother();
  };

  const save = async () => {
    if (!takeUrl) return;
    setSaving(true);
    try {
      await saveRecording(takeUrl);
      setSavedUrl(takeUrl);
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
    // The footer's dialog sits elsewhere on the page, but React still sends its keys here.
    // Closing it must not leave the results and lose the take.
    if (!event.currentTarget.contains(event.target as Node)) return;
    if (confirming) keepGoing();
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
            getLevel={!ended ? getVoiceLevel : playing ? getPlaybackLevel : getReplayLevel}
            active={live || playing || waiting}
            originRef={ringRef}
          />
        </div>

        <div className={results ? "results-hero" : "stage-screen"}>
          <div ref={ringRef} className="recording-stage-ring relative">
            <TimerRing
              getElapsedMs={getDisplayMs}
              getPlayedMs={canPlay ? getPlayedMs : undefined}
              compact={ended}
            />
            {canPlay && (
              <RingPlayback
                audioRef={audioRef}
                playing={playing}
                durationSec={getDuration()}
                getPosition={getPosition}
                getLevel={getPlaybackLevel}
                speed={getSpeed()}
              />
            )}
          </div>

          <div
            ref={controlsRef}
            className="relative -mt-5 flex min-h-32 w-full justify-center px-4"
          >
            {!confirming && (
              <div
                key="controls"
                className={cn(
                  "control-group is-centered flex h-24 items-center gap-md",
                  !settled && "is-first",
                  controlsHidden && "is-hidden",
                )}
              >
                {/* Spans carry the reveal, so it never fights the buttons' own transitions. */}
                <span>
                  <SideButton
                    label="Start over"
                    icon={RotateCw}
                    disabled={busy}
                    onClick={startOver}
                  />
                </span>
                <span>
                  <Button
                    size="icon-4xl"
                    className="hover-ring-primary"
                    aria-label={!ended ? "Stop recording" : playing ? "Pause" : "Listen back"}
                    disabled={ended && !takeUrl}
                    onClick={ended ? togglePlayback : onStop}
                  >
                    <SwapIcon icon={!ended ? Square : playing ? Pause : Play} />
                  </Button>
                </span>
                <span>
                  <SideButton
                    label={ended ? "Save take" : "Discard take"}
                    icon={ended ? Download : CircleX}
                    disabled={ended && (saving || !takeUrl)}
                    onClick={ended ? save : () => ask("discard")}
                  />
                </span>
              </div>
            )}

            {confirming && (
              <ActionPanel key={confirming} message={CONFIRM_COPY[confirming].prompt}>
                <Button size="2xl" autoFocus onClick={keepGoing}>
                  {CONFIRM_COPY[confirming].keep}
                </Button>
                <Button variant="secondary" size="2xl" className="shadow-none" onClick={confirm}>
                  {CONFIRM_COPY[confirming].action}
                </Button>
              </ActionPanel>
            )}

            {/* Hangs below the buttons, so nothing moves when it comes and goes. */}
            {ended && !results && !confirming && (
              <div
                className={cn(
                  "control-group absolute top-30 flex flex-col items-center gap-md pb-6 transition-opacity duration-500",
                  hasResults && "opacity-0",
                )}
              >
                <p
                  role="status"
                  className="stage-note text-center text-paragraph-regular text-muted-foreground"
                >
                  {describeAnalysis(analysis, takeUrl !== null)}
                  {analysis.status === "loading" && (
                    <span aria-hidden className="tabular-nums">
                      {" "}
                      {Math.round(analysis.progress * 100)}%
                    </span>
                  )}
                </p>
                {analysis.status === "failed" && (
                  <Button
                    variant="secondary"
                    size="2xl"
                    className="shadow-none"
                    onClick={onRetryAnalysis}
                  >
                    Try again
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {results && (
          <div className="relative px-6 pt-4 pb-24">
            <p role="status" className="sr-only">
              Your results are ready.
            </p>
            <Results analysis={results} seconds={getDuration() * getSpeed()} />
            <div className="mt-16 flex flex-wrap justify-center gap-sm">
              <Button size="2xl" disabled={busy} onClick={recordAnother}>
                New take
              </Button>
              <Button variant="secondary" size="2xl" className="shadow-none" onClick={onExit}>
                Back to home
              </Button>
            </div>
          </div>
        )}
        {results && <Footer />}
      </div>
      {results && <BottomBlur className="absolute" />}
    </section>
  );
}

/** Remounts on change, so each new icon plays its entrance. */
function SwapIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span key={Icon.displayName} className="icon-swap flex">
      <Icon />
    </span>
  );
}

function SideButton({
  label,
  icon,
  ...props
}: { label: string; icon: LucideIcon } & React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="secondary"
      size="icon-2xl"
      className="hover-ring-secondary"
      aria-label={label}
      title={label}
      {...props}
    >
      <SwapIcon icon={icon} />
    </Button>
  );
}

function ActionPanel({ message, children }: { message: string; children: React.ReactNode }) {
  return (
    <div className="control-group flex flex-col items-center gap-md">
      <p
        role="status"
        className="stage-note text-center text-paragraph-regular text-muted-foreground"
      >
        {message}
      </p>
      <div className="flex flex-wrap justify-center gap-sm">{children}</div>
    </div>
  );
}
