"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MicBlockReason, MicPermissionStatus } from "@/hooks/useMicPermission";

const BLOCK_MESSAGES: Record<MicBlockReason, string> = {
  denied: "Microphone blocked. Check your browser settings and try again.",
  "no-device": "No microphone detected. Connect one and try again.",
  unsupported:
    "Your browser doesn't support recording. Please use Chrome, Firefox, Safari, or Edge.",
};

const PENDING_LABELS: Partial<Record<MicPermissionStatus, string>> = {
  requesting: "Waiting for permission…",
  starting: "Getting ready…",
};

export interface RecordCtaProps {
  onRecord: () => void;
  status: MicPermissionStatus;
  blockReason: MicBlockReason | null;
}

export function RecordCta({ onRecord, status, blockReason }: RecordCtaProps) {
  // The page has two CTAs; only the one that was pressed shows the message.
  const [pressed, setPressed] = useState(false);
  const pendingLabel = PENDING_LABELS[status];

  return (
    <div className="relative flex flex-col items-center">
      <Button
        size="2xl"
        className="hover-ring-primary"
        disabled={Boolean(pendingLabel)}
        onClick={() => {
          setPressed(true);
          onRecord();
        }}
      >
        {pendingLabel ?? "Start recording"}
        {!pendingLabel && <ArrowRight />}
      </Button>
      {pressed && blockReason && (
        <p
          role="status"
          className="absolute top-full mt-3 w-72 text-center text-paragraph-small text-muted-foreground md:w-max"
        >
          {BLOCK_MESSAGES[blockReason]}
        </p>
      )}
    </div>
  );
}
