"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WipBanner } from "@/components/landing/wip-banner";
import { TopBar } from "@/components/landing/top-bar";
import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Closer } from "@/components/landing/closer";
import { Footer } from "@/components/landing/footer";
import { RecordingStage } from "@/components/recording/recording-stage";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useMicLevel } from "@/hooks/useMicLevel";
import { useMicPermission } from "@/hooks/useMicPermission";
import { useSpeechAnalysis } from "@/hooks/useSpeechAnalysis";
import { useStopwatch } from "@/hooks/useStopwatch";
import { cn } from "@/lib/utils";

/**
 * landing ──record──▶ recording ──stop──▶ ended
 *    ▲                    │                 │
 *    └──────discard───────┴──────done───────┘
 */
type View = "landing" | "recording" | "ended";

const STAGE_EXIT_MS = 350; // keep in sync with .recording-stage.is-leaving

export default function Home() {
  const [view, setView] = useState<View>("landing");
  const [leaving, setLeaving] = useState(false);
  const [takeUrl, setTakeUrl] = useState<string | null>(null);
  const { status, blockReason, requestPermission } = useMicPermission();
  const stopwatch = useStopwatch();
  const streamRef = useRef<MediaStream | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const recorder = useAudioRecorder();
  const micLevel = useMicLevel();
  const speech = useSpeechAnalysis();

  const landingActive = view === "landing" || leaving;
  const showsResults = view === "ended" && speech.state.status === "done";
  const isAcquiringMic = status === "requesting" || status === "starting";

  const releaseStream = useCallback(() => {
    micLevel.disconnect();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, [micLevel]);

  // Safety net: no lingering mic indicator if the page unmounts mid-session.
  useEffect(() => releaseStream, [releaseStream]);

  // The take lives only in memory: free it once it's replaced or left behind.
  useEffect(() => {
    if (!takeUrl) return;
    return () => URL.revokeObjectURL(takeUrl);
  }, [takeUrl]);

  useEffect(() => {
    if (view === "landing") return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, [view]);

  const handleStop = async () => {
    stopwatch.pause();
    const audio = await recorder.stop();
    if (!audio) return; // already finishing, or discarded meanwhile
    releaseStream();
    setTakeUrl(audio.size > 0 ? URL.createObjectURL(audio) : null);
    setView("ended");
    if (audio.size > 0) speech.analyse(audio);
  };

  const handleExit = () => {
    stopwatch.pause();
    recorder.discard();
    releaseStream();
    setLeaving(true);
    setTimeout(() => {
      setLeaving(false);
      setView("landing");
      setTakeUrl(null);
      speech.reset();
      triggerRef.current?.focus({ preventScroll: true });
    }, STAGE_EXIT_MS);
  };

  const handleRecord = async () => {
    if (view === "landing") triggerRef.current = document.activeElement as HTMLElement;
    const stream = await requestPermission();
    if (!stream) {
      // Mic was lost between takes: the landing CTA explains why.
      if (view === "ended") handleExit();
      return;
    }
    streamRef.current = stream;
    recorder.start(stream, handleStop);
    micLevel.connect(stream);
    stopwatch.restart();
    setTakeUrl(null);
    speech.reset();
    speech.prepare(); // so the model is ready by the time they stop
    setView("recording");
  };

  const handlePause = () => {
    stopwatch.pause();
    recorder.pause();
  };

  const handleResume = () => {
    stopwatch.resume();
    recorder.resume();
  };

  const handleRestart = () => {
    if (streamRef.current) recorder.start(streamRef.current, handleStop);
    stopwatch.restart();
  };

  const cta = { onRecord: handleRecord, status, blockReason };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <div className={cn("collapsible", !landingActive && "is-collapsed")} inert={!landingActive}>
        <div className="overflow-hidden">
          <WipBanner />
        </div>
      </div>
      <TopBar
        solid={!landingActive}
        frosted={showsResults}
        onHome={view === "ended" && !leaving ? handleExit : undefined}
      />
      <div
        className={cn("landing-content flex flex-col flex-1", !landingActive && "is-away")}
        inert={!landingActive}
      >
        <main className="flex flex-col flex-1">
          <Hero {...cta} />
          <Features />
          <HowItWorks />
          <Closer {...cta} />
        </main>
        <Footer />
      </div>
      {/* Sticky blur panel */}
      {(landingActive || showsResults) && (
        <div
          className={cn(
            "fixed bottom-0 left-0 right-0 h-24 pointer-events-none",
            showsResults ? "z-45" : "z-30"
          )}
          style={{
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(24px)",
            maskImage: "linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,1))",
            WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,1))",
            background: "transparent",
          }}
        />
      )}
      {view !== "landing" && (
        <RecordingStage
          stopwatch={stopwatch}
          getVoiceLevel={micLevel.getLevel}
          takeUrl={takeUrl}
          ended={view === "ended"}
          analysis={speech.state}
          onRetryAnalysis={speech.retry}
          leaving={leaving}
          busy={isAcquiringMic}
          onPause={handlePause}
          onResume={handleResume}
          onStop={handleStop}
          onRestart={handleRestart}
          onRecordAnother={handleRecord}
          onExit={handleExit}
        />
      )}
    </div>
  );
}
