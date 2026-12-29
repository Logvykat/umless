"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MicBlockReason } from "@/hooks/useMicPermission";

const BLOCK_MESSAGES: Record<MicBlockReason, string> = {
  denied: "Microphone blocked. Check your browser settings and try again.",
  "no-device": "No microphone detected. Connect one and try again.",
  unsupported:
    "Your browser doesn't support recording. Please use Chrome, Firefox, Safari, or Edge.",
};

export interface RecordCtaProps {
  onRecord: () => void;
  isRequesting: boolean;
  blockReason: MicBlockReason | null;
}

export function RecordCta({ onRecord, isRequesting, blockReason }: RecordCtaProps) {
  // The page has two CTAs; only the one that was pressed shows the message.
  const [pressed, setPressed] = useState(false);

  return (
    <div className="relative flex flex-col items-center">
      <Button
        size="2xl"
        className="hover-ring-primary"
        disabled={isRequesting}
        onClick={() => {
          setPressed(true);
          onRecord();
        }}
      >
        {isRequesting ? "Waiting for permission…" : "Start recording"}
        {!isRequesting && <ArrowRight />}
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
