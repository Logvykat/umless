"use client";

import { Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DotPattern } from "./dot-pattern";
import { RecordCta, type RecordCtaProps } from "./record-cta";
import { useScrollReveal } from "@/hooks/useScrollReveal";

export function Hero(cta: RecordCtaProps) {
  const { ref, isRevealed } = useScrollReveal({ immediate: true, delay: 150 });

  return (
    <section
      ref={ref}
      className={`relative bg-background${isRevealed ? " is-revealed" : ""}`}
    >
      <div className="absolute inset-x-0 top-0 h-[720px] md:h-[900px] pointer-events-none">
      <DotPattern animated fadeBottom />
      </div>
      <div className="relative z-10 flex flex-col items-center text-center px-6 pt-16 pb-16 md:pt-24 md:pb-24 w-full max-w-[960px] mx-auto">
        <Badge
          variant="outline"
          className="mb-8"
          data-reveal-child
          data-stagger-index="0"
        >
          <Globe />
          English only
        </Badge>

        {/* H1 — w-full so it fills the constrained container */}
        <h1
          className="w-full font-display font-semibold text-[min(36px,9.6vw)] leading-[1.17] tracking-[-1.5px] text-foreground mb-6 md:text-[72px] md:leading-[80px]"
          data-reveal-child
          data-stagger-index="1"
        >
          Rehearse in private.
          <br />
          Deliver in public.
        </h1>

        {/* Subtitle — 18px Inter, line-height 32px per Figma (paragraph/title) */}
        <p
          className="text-[18px] leading-[32px] text-copy max-w-[485px] mb-9"
          data-reveal-child
          data-stagger-index="2"
        >
          A free speech timer that catches your fillers, tracks your pace, and
          respects your time. Built for Toastmasters milestones: 5, 6, and 7
          minutes.
        </p>

        <span data-reveal-child data-stagger-index="3">
          <RecordCta {...cta} />
        </span>

      </div>
    </section>
  );
}
