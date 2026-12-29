"use client";

import { useCallback, useRef, useState } from "react";

/**
 * How long to wait before telling the user to look for a browser prompt. Some
 * browsers report "prompt" even when they won't ask, so a quick start means
 * there was no prompt to mention.
 */
const PROMPT_HINT_MS = 700;

/**
 * Permission state machine:
 *  - idle:        nothing has happened yet
 *  - requesting:  the browser prompt is waiting for the user
 *  - starting:    access is allowed, the microphone is warming up
 *  - granted:     user allowed access
 *  - failed:      retry-friendly failure (first dismissal). Stay quiet.
 *  - blocked:     retrying won't fix it. This is when the inline message shows.
 */
export type MicPermissionStatus =
  | "idle"
  | "requesting"
  | "starting"
  | "granted"
  | "failed"
  | "blocked";

export type MicBlockReason =
  | "denied" // user clicked Block, or pre-blocked at browser level
  | "no-device" // no microphone connected
  | "unsupported"; // browser lacks getUserMedia or MediaRecorder

export function useMicPermission() {
  const [status, setStatus] = useState<MicPermissionStatus>("idle");
  const [blockReason, setBlockReason] = useState<MicBlockReason | null>(null);

  // Decides failed vs blocked on soft errors. Resets on success.
  const attemptsRef = useRef(0);

  /** Resolves with a live stream, or null on any failure. The caller owns the stream. */
  const requestPermission = useCallback(async (): Promise<MediaStream | null> => {
    const block = (reason: MicBlockReason) => {
      setStatus("blocked");
      setBlockReason(reason);
      return null;
    };

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      return block("unsupported");
    }

    attemptsRef.current += 1;
    setStatus("starting");

    // Tells "blocked" and "already allowed" apart from "about to be asked".
    let permission: PermissionStatus | undefined;
    let promptHint: ReturnType<typeof setTimeout> | undefined;
    try {
      permission = await navigator.permissions?.query({
        name: "microphone" as PermissionName,
      });
      if (permission?.state === "denied") return block("denied");
      if (permission?.state === "prompt") {
        promptHint = setTimeout(() => setStatus("requesting"), PROMPT_HINT_MS);
        permission.onchange = () => {
          clearTimeout(promptHint);
          if (permission?.state === "granted") setStatus("starting");
        };
      }
    } catch {
      // Permissions API doesn't cover the microphone in this browser. Fall through.
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      attemptsRef.current = 0;
      setStatus("granted");
      setBlockReason(null);
      return stream;
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotFoundError" || name === "OverconstrainedError") {
        return block("no-device");
      }
      if (name === "NotAllowedError" && attemptsRef.current >= 2) {
        return block("denied");
      }
      setStatus("failed");
      setBlockReason(null);
      return null;
    } finally {
      clearTimeout(promptHint);
      if (permission) permission.onchange = null;
    }
  }, []);

  return { status, blockReason, requestPermission };
}
