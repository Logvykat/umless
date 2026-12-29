"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { analyseSpeech, type Analysis } from "@/lib/analysis";
import { decodeSpeech, describeWaveform } from "@/lib/analysis/audio";
import type {
  TranscriberRequest,
  TranscriberResponse,
} from "@/lib/analysis/transcriber.worker";

export type AnalysisState =
  | { status: "idle" }
  /** The page is still fetching the speech model. */
  | { status: "loading"; progress: number }
  | { status: "analysing"; progress: number; step: number }
  | { status: "done"; analysis: Analysis }
  | { status: "failed" };

const REPLAY_STEP_MS = 90;

export function useSpeechAnalysis() {
  const [state, setState] = useState<AnalysisState>({ status: "idle" });
  const workerRef = useRef<Worker | null>(null);
  const jobRef = useRef(0); // 0 = nothing in progress
  const nextJobRef = useRef(1);
  const audioRef = useRef<Blob | null>(null);
  const samplesRef = useRef<Float32Array | null>(null);
  const waveformRef = useRef<number[]>([]);
  const modelRef = useRef({ ready: false, progress: 0 });

  const getWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(
      new URL("../lib/analysis/transcriber.worker.ts", import.meta.url),
      { type: "module" }
    );
    worker.onmessage = ({ data }: MessageEvent<TranscriberResponse>) => {
      if (data.type === "loading" || data.type === "ready") {
        const ready = data.type === "ready";
        modelRef.current = { ready, progress: ready ? 1 : data.progress };
        if (!jobRef.current) return; // loading quietly in the background
        setState(
          ready
            ? { status: "analysing", progress: 0, step: 0 }
            : { status: "loading", progress: data.progress }
        );
        return;
      }
      // A failed background load is retried when there's something to analyse.
      if (data.job === null || data.job !== jobRef.current) return;
      if (data.type === "progress") {
        setState({ status: "analysing", progress: data.progress, step: data.step });
      } else if (data.type === "done" && samplesRef.current) {
        jobRef.current = 0;
        setState({
          status: "done",
          analysis: analyseSpeech(data.transcript, samplesRef.current),
        });
      } else if (data.type === "error") {
        console.error("Speech analysis failed:", data.message);
        jobRef.current = 0;
        setState({ status: "failed" });
      }
    };
    worker.onerror = () => {
      worker.terminate();
      workerRef.current = null;
      modelRef.current = { ready: false, progress: 0 };
      if (jobRef.current) setState({ status: "failed" });
      jobRef.current = 0;
    };
    workerRef.current = worker;
    return worker;
  }, []);

  const send = useCallback(
    (request: TranscriberRequest, transfer: Transferable[] = []) =>
      getWorker().postMessage(request, transfer),
    [getWorker]
  );

  /** Fetches the model ahead of time, unless the visitor asked browsers to save data. */
  const prepare = useCallback(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!connection?.saveData) send({ type: "load" });
  }, [send]);

  const analyse = useCallback(
    async (audio: Blob) => {
      const job = nextJobRef.current++;
      jobRef.current = job;
      audioRef.current = audio;
      setState(
        modelRef.current.ready
          ? { status: "analysing", progress: 0, step: 0 }
          : { status: "loading", progress: modelRef.current.progress }
      );
      try {
        const samples = await decodeSpeech(audio);
        if (jobRef.current !== job) return;
        samplesRef.current = samples;
        waveformRef.current = describeWaveform(samples);
        const copy = samples.slice(); // the worker takes ownership of what it's sent
        send({ type: "transcribe", job, samples: copy }, [copy.buffer]);
      } catch (error) {
        if (jobRef.current !== job) return;
        console.error("Couldn't read the recording:", error);
        jobRef.current = 0;
        setState({ status: "failed" });
      }
    },
    [send]
  );

  /** The take's own loudness, replayed fast: what the voice dots show while Umless listens. */
  const getReplayLevel = useCallback(() => {
    const waveform = waveformRef.current;
    if (waveform.length === 0) return 0;
    return waveform[Math.floor(performance.now() / REPLAY_STEP_MS) % waveform.length];
  }, []);

  /** The take's loudness at a point in it. Both the share and the result are 0-1. */
  const getTakeLevel = useCallback((share: number) => {
    const waveform = waveformRef.current;
    return waveform[Math.floor(share * waveform.length)] ?? 0;
  }, []);

  const retry = useCallback(() => {
    if (audioRef.current) analyse(audioRef.current);
  }, [analyse]);

  /** Forgets the take and stops any work on it. */
  const reset = useCallback(() => {
    if (jobRef.current) send({ type: "cancel" });
    jobRef.current = 0;
    audioRef.current = null;
    samplesRef.current = null;
    waveformRef.current = [];
    setState({ status: "idle" });
  }, [send]);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    []
  );

  return useMemo(
    () => ({ state, prepare, analyse, retry, reset, getReplayLevel, getTakeLevel }),
    [state, prepare, analyse, retry, reset, getReplayLevel, getTakeLevel]
  );
}
