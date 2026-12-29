"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";

// Speech range in dBFS: below FLOOR counts as silence, CEILING is a strong voice.
const FLOOR_DB = -52;
const CEILING_DB = -16;

/** Reads the live loudness of a mic stream as 0–1. Analysis only, never audible. */
export function useMicLevel() {
  const contextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const samplesRef = useRef<Float32Array<ArrayBuffer> | null>(null);

  const disconnect = useCallback(() => {
    contextRef.current?.close();
    contextRef.current = null;
    analyserRef.current = null;
  }, []);

  const connect = useCallback(
    (stream: MediaStream) => {
      disconnect();
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      context.resume().catch(() => {}); // Safari can start suspended
      contextRef.current = context;
      analyserRef.current = analyser;
      samplesRef.current = new Float32Array(analyser.fftSize);
    },
    [disconnect]
  );

  const getLevel = useCallback(() => {
    const analyser = analyserRef.current;
    const samples = samplesRef.current;
    if (!analyser || !samples) return 0;
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const sample of samples) sum += sample * sample;
    const db = 10 * Math.log10(sum / samples.length + 1e-10);
    return Math.min(1, Math.max(0, (db - FLOOR_DB) / (CEILING_DB - FLOOR_DB)));
  }, []);

  useEffect(() => disconnect, [disconnect]);

  return useMemo(
    () => ({ connect, disconnect, getLevel }),
    [connect, disconnect, getLevel]
  );
}
