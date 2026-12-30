"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, Share2 } from "lucide-react";
import preview from "@/app/opengraph-image.png";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const COPIED_MS = 2000;

/** Touch devices have a share menu people know; desktop ones are mostly unfamiliar. */
const usesShareMenu = () =>
  typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

export function ShareButton() {
  const [open, setOpen] = useState(false);
  const copyRef = useRef<HTMLButtonElement>(null);

  const handleOpenChange = (next: boolean) => {
    if (!next || !usesShareMenu()) return setOpen(next);
    navigator
      .share({ title: "Umless", url: window.location.origin })
      .catch((error: DOMException) => {
        if (error.name !== "AbortError") setOpen(true); // closing the menu is fine
      });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={<Button variant="secondary" size="lg" className="h-10 gap-2 rounded-full px-4" />}
      >
        <Share2 />
        Share
      </DialogTrigger>
      <DialogContent initialFocus={copyRef}>
        <DialogTitle className="pr-12">Pass it on</DialogTitle>
        <DialogDescription className="mt-3">
          Know someone with a speech coming up?
        </DialogDescription>
        <Image
          src={preview}
          alt=""
          sizes="(min-width: 640px) 480px, 90vw"
          className="mt-8 rounded-2xl border border-border"
        />
        <CopyLink copyRef={copyRef} />
      </DialogContent>
    </Dialog>
  );
}

function CopyLink({ copyRef }: { copyRef: React.Ref<HTMLButtonElement> }) {
  const url = window.location.origin;
  const linkRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [result]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setResult("copied");
    } catch {
      linkRef.current?.select(); // so it can be copied by hand
      setResult("failed");
    }
  };

  return (
    <>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          ref={linkRef}
          readOnly
          value={url.replace(/^https?:\/\//, "")}
          aria-label="Link to Umless"
          className="h-14 min-w-0 rounded-full bg-secondary px-6 text-paragraph-regular outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-1"
          onFocus={(event) => event.target.select()}
        />
        {/* A fixed width, so nothing shifts when the label changes. */}
        <Button
          ref={copyRef}
          size="2xl"
          className="hover-ring-primary px-4 sm:w-40"
          onClick={copy}
        >
          {result === "copied" && <Check />}
          {result === "copied" ? "Copied" : result === "failed" ? "Couldn't copy" : "Copy link"}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {result === "copied" && "Link copied"}
        {result === "failed" && "Copying is blocked. The link is selected instead."}
      </p>
    </>
  );
}
