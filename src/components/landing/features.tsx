"use client";

import { CircleGauge, MessageSquare, PauseCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const FEATURES: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: CircleGauge,
    title: "Speaking pace",
    description:
      "Are you rushing or dragging? Words-per-minute, measured against benchmarks.",
  },
  {
    icon: MessageSquare,
    title: "Filler words",
    description:
      "Every um, uh, like, you know, and more — counted, highlighted, unavoidable.",
  },
  {
    icon: PauseCircle,
    title: "Pauses",
    description:
      "Silence isn't empty. See how often you paused, and how long you held it.",
  },
];

const PILLS = ["No signup", "English only", "Free", "Private", "Powered by Whisper"];

export function Features() {
  const { ref, isRevealed } = useScrollReveal({ threshold: 0.2, delay: 600 });

  return (
    <section
      ref={ref}
      className={`pb-12 bg-background${isRevealed ? " is-revealed" : ""}`}
    >
      <div className="max-w-[1100px] mx-auto">
        <h2
          className="font-display font-semibold text-[32px] leading-none tracking-[-1px] text-center mb-12 md:text-[48px]"
          data-reveal-child
          data-stagger-index="0"
        >
          The honest playback
        </h2>

        <div className="grid grid-cols-1 gap-8 mb-8 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }, idx) => (
            <Card
              key={title}
              variant="feature"
              data-reveal-child
              data-stagger-index={idx + 1}
            >
              {/* Icon container — white rounded square, soft shadow */}
              <div className="size-12 rounded-[40px] bg-white flex items-center justify-center shrink-0 shadow-sm-soft">
                <Icon className="size-6 text-foreground" strokeWidth={1.5} />
              </div>

              <div className="flex flex-col gap-4">
                <h3 className="font-display font-semibold text-[32px] leading-[36px] tracking-[-1px] text-foreground">
                  {title}
                </h3>
                <p className="text-[18px] leading-[27px] text-foreground/80">
                  {description}
                </p>
              </div>
            </Card>
          ))}
        </div>

        {/* Pill carousel — infinite right-to-left marquee */}
        <div
          className="overflow-hidden"
          data-reveal-child
          data-stagger-index="4"
        >
          <div className="pill-carousel-wrapper">
            <div className="pill-carousel">
              {[...PILLS, ...PILLS, ...PILLS, ...PILLS].map((pill, i) => (
                <Badge key={i} variant="outline" size="2xl" className="shrink-0 mx-2">
                  {pill}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <p
          className="mx-auto mt-8 max-w-[485px] px-6 text-center text-paragraph-regular text-balance text-muted-foreground"
          data-reveal-child
          data-stagger-index="5"
        >
          Whisper, an open speech model, does the listening right in your browser.
          Your recording never leaves it.
        </p>
      </div>
    </section>
  );
}