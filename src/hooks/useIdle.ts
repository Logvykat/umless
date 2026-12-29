"use client";

import { useEffect, useState } from "react";

const ACTIVITY = ["pointermove", "pointerdown", "keydown"] as const;

/** True after `timeoutMs` without pointer or keyboard activity, while enabled. */
export function useIdle(timeoutMs: number, enabled: boolean) {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), timeoutMs);
    };
    const wake = () => {
      setIdle(false);
      arm();
    };
    arm();
    ACTIVITY.forEach((type) => window.addEventListener(type, wake));
    return () => {
      clearTimeout(timer);
      ACTIVITY.forEach((type) => window.removeEventListener(type, wake));
    };
  }, [timeoutMs, enabled]);

  return enabled && idle;
}
