"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";

/**
 * Records a mic stream into memory. Nothing is uploaded or written to disk.
 */
export function useAudioRecorder() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  /** Drops the current recording, if any. */
  const discard = useCallback(() => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    chunksRef.current = [];
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, []);

  /**
   * Starts a new recording, dropping the current one. `onInterrupted` fires if it
   * ends on its own (mic unplugged, permission revoked); call `stop()` from there
   * to keep what was captured.
   */
  const start = useCallback(
    (stream: MediaStream, onInterrupted: () => void) => {
      discard();
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        if (recorderRef.current === recorder) onInterrupted();
      };
      recorder.start(1000); // flush every second, so an interruption loses little
      recorderRef.current = recorder;
      chunksRef.current = chunks;
    },
    [discard]
  );

  const pause = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.pause();
  }, []);

  const resume = useCallback(() => {
    if (recorderRef.current?.state === "paused") recorderRef.current.resume();
  }, []);

  /** Finishes the recording. Resolves with the audio, or null if nothing was in progress. */
  const stop = useCallback(async (): Promise<Blob | null> => {
    const recorder = recorderRef.current;
    const chunks = chunksRef.current;
    if (!recorder) return null;
    recorderRef.current = null;
    chunksRef.current = [];

    if (recorder.state !== "inactive") {
      await new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
        recorder.stop();
      });
    }
    return new Blob(chunks, { type: recorder.mimeType });
  }, []);

  useEffect(() => discard, [discard]);

  return useMemo(
    () => ({ start, pause, resume, stop, discard }),
    [start, pause, resume, stop, discard]
  );
}
