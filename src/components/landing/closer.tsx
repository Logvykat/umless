"use client";

import { Mic } from "lucide-react";
import { IconBubble } from "@/components/ui/icon-bubble";
import { DotPattern } from "./dot-pattern";
import { RecordCta, type RecordCtaProps } from "./record-cta";
import { SectionTitle } from "./section-title";
import { useScrollReveal } from "@/hooks/useScrollReveal";

export function Closer(cta: RecordCtaProps) {
  const { ref, isRevealed } = useScrollReveal({ threshold: 0.2 });

  return (
    <section
      ref={ref}
      className={`relative overflow-hidden py-24 px-6 border-t border-border bg-muted${isRevealed ? " is-revealed" : ""}`}
    >
      <DotPattern variant="dark"/>

      <div className="relative z-10 flex flex-col items-center text-center max-w-[32rem] md:max-w-[40rem] mx-auto">
        <IconBubble icon={Mic} className="mb-8" data-reveal-child data-stagger-index="0" />

        <SectionTitle className="mb-6" data-reveal-child data-stagger-index="1">
          Ready to hear yourself?
        </SectionTitle>

        <p
          className="text-base text-muted-foreground mb-8 max-w-[20rem] md:max-w-[24rem] md:text-paragraph-large"
          data-reveal-child
          data-stagger-index="2"
        >
          Five to seven minutes. The Toastmasters speech you want to nail.
        </p>

        <span data-reveal-child data-stagger-index="3">
          <RecordCta {...cta} />
        </span>

      </div>
    </section>
  );
}
