"use client";

import { CircleGauge, Info, MessageSquare, PauseCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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

const PILLS = ["No signup", "English only", "Free", "Private"];
const PILL_COPIES = 4; // the marquee moves by one copy, then loops

export function Features() {
  const { ref, isRevealed } = useScrollReveal({ threshold: 0.2, delay: 600 });

  return (
    <section
      ref={ref}
      className={`px-6 pb-12 bg-background${isRevealed ? " is-revealed" : ""}`}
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
              <div className="size-12 rounded-[40px] bg-icon-bubble flex items-center justify-center shrink-0 shadow-sm-soft">
                <Icon className="size-6 text-foreground" strokeWidth={1.5} />
              </div>

              <div className="flex flex-col gap-4">
                <h3 className="font-display font-semibold text-[32px] leading-[36px] tracking-[-1px] text-foreground">
                  {title}
                </h3>
                <p className="text-[18px] leading-[27px] text-copy">
                  {description}
                </p>
              </div>
            </Card>
          ))}
        </div>

        {/* Pill carousel — infinite right-to-left marquee */}
        <div
          className="overflow-clip"
          data-reveal-child
          data-stagger-index="4"
        >
          <div className="pill-carousel-wrapper">
            <div className="pill-carousel">
              {Array.from({ length: PILL_COPIES }, (_, copy) => (
                <div key={copy} className="flex shrink-0" aria-hidden={copy > 0}>
                  {PILLS.map((pill) => (
                    <Badge key={pill} variant="outline" size="2xl" className="mx-2">
                      {pill}
                    </Badge>
                  ))}
                  <WhisperPill focusable={copy === 0} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Explains itself on hover, tap or keyboard focus. */
function WhisperPill({ focusable }: { focusable: boolean }) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={100}
        tabIndex={focusable ? 0 : -1}
        render={
          <Badge
            variant="outline"
            size="2xl"
            className="mx-2 cursor-help"
            render={<button type="button" />}
          />
        }
      >
        Powered by Whisper
        <Info aria-hidden />
      </PopoverTrigger>
      <PopoverContent initialFocus={false}>
        Whisper, an open speech model, does the listening right in your browser. Your
        recording never leaves it.
      </PopoverContent>
    </Popover>
  );
}
