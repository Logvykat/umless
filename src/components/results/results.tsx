"use client";

import {
  CircleGauge,
  MessageSquare,
  PauseCircle,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import type { Analysis, Outcome } from "@/lib/analysis";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";

// The usual range for speeches and presentations, in words per minute.
const PACE_MIN = 130;
const PACE_MAX = 150;

const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

function describePace(wpm: number) {
  const range = `${PACE_MIN}–${PACE_MAX}`;
  if (wpm < PACE_MIN) return `Slower than the usual ${range} for a speech.`;
  if (wpm > PACE_MAX) return `Faster than the usual ${range} for a speech.`;
  return `Right inside the usual ${range} for a speech.`;
}

function describeFillers({ fillers, minutes }: Analysis, total: number) {
  if (total === 0) return "None that we heard. Enjoy it.";
  if (minutes < 1) return `Mostly “${fillers[0].label}”.`;
  return `About ${(total / minutes).toFixed(1)} a minute. Mostly “${fillers[0].label}”.`;
}

function describePauses({ pauseCount, longestPauseSec }: Analysis) {
  if (pauseCount === 0) return "No silence of a second or longer.";
  return `Silences of a second or longer. The longest took ${longestPauseSec.toFixed(1)} seconds.`;
}

/** The ring and its buttons pass through here on their way up. */
const REVEAL_AFTER_MS = 450;
/** For blocks already on screen by then; further down they appear on scroll. */
const CARDS_AFTER_MS = REVEAL_AFTER_MS + 160;
const REST_AFTER_MS = CARDS_AFTER_MS + 240;
const STAGGER_MS = 80;

const MIN_SEC = 5 * 60;
const MAX_SEC = 7 * 60;

/** What the ring shows, in words. Without anything to analyse, what went wrong instead. */
function describeTake(outcome: Outcome, seconds: number) {
  if (outcome === "unclear") {
    return {
      title: "Was that English?",
      description:
        "We heard you, but couldn't make out enough English words to analyse. For now, Umless only understands English. If that was English, try again closer to the mic.",
    };
  }
  if (outcome === "silent") {
    return {
      title: "We didn't hear you",
      description:
        "This take sounds silent. Check that the right microphone is on, then record another.",
    };
  }
  if (seconds < MIN_SEC) {
    return {
      title: "Under 5 minutes",
      description: "Good for a warm-up. A full Toastmasters speech runs 5 to 7.",
    };
  }
  if (seconds <= MAX_SEC) {
    return { title: "Right on time", description: "A Toastmasters speech runs 5 to 7 minutes." };
  }
  return {
    title: "Over 7 minutes",
    description: "A Toastmasters speech runs 5 to 7. Something can go.",
  };
}

export function Results({
  analysis,
  seconds,
}: {
  analysis: Analysis;
  /** Length of the take, as the ring shows it. */
  seconds: number;
}) {
  const { title, description } = describeTake(analysis.outcome, seconds);
  const { ref, isRevealed } = useScrollReveal<HTMLDivElement>({
    immediate: true,
    delay: REVEAL_AFTER_MS,
  });

  return (
    <section className="mx-auto w-full max-w-[1100px]">
      <div
        ref={ref}
        className={cn("mx-auto mb-12 max-w-[640px] text-center", isRevealed && "is-revealed")}
      >
        <h2
          className="font-display text-page-title font-semibold tracking-[-1.5px] text-balance"
          data-reveal-child
          data-stagger-index="0"
        >
          {title}
        </h2>
        <p
          className="mt-3 text-paragraph-large text-balance text-foreground/80"
          data-reveal-child
          data-stagger-index="1"
        >
          {description}
        </p>
      </div>
      {analysis.outcome === "ok" && <Findings analysis={analysis} />}
    </section>
  );
}

function IconBubble({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-background shadow-sm-soft">
      <Icon className="size-6 text-foreground" strokeWidth={1.5} />
    </div>
  );
}

function Findings({ analysis }: { analysis: Analysis }) {
  const { fillers, wordsPerMinute, pauseCount } = analysis;
  const total = fillers.reduce((sum, { count }) => sum + count, 0);
  const { ref: pillsRef, isRevealed: pillsRevealed } = useScrollReveal<HTMLUListElement>({
    threshold: 0.2,
    delay: REST_AFTER_MS,
  });
  // Watches the heading only: a share of a long transcript may never fit on a phone.
  const { ref: heardRef, isRevealed: heardRevealed } = useScrollReveal<HTMLHeadingElement>({
    threshold: 0.2,
    delay: REST_AFTER_MS,
  });

  return (
    <>
      <div className="mb-8 grid grid-cols-1 gap-8 md:grid-cols-3">
        <MetricCard
          index={0}
          icon={CircleGauge}
          value={wordsPerMinute}
          label={`${plural(wordsPerMinute, "word")} a minute`}
          description={describePace(wordsPerMinute)}
        />
        <MetricCard
          index={1}
          icon={MessageSquare}
          value={total}
          label={`filler ${plural(total, "word")}`}
          description={describeFillers(analysis, total)}
        />
        <MetricCard
          index={2}
          icon={PauseCircle}
          value={pauseCount}
          label={plural(pauseCount, "pause")}
          description={describePauses(analysis)}
        />
      </div>

      {total > 0 && (
        <ul
          ref={pillsRef}
          aria-label="Filler words, most frequent first"
          className={cn(
            "reveal-unit mb-8 flex flex-wrap justify-center gap-md",
            pillsRevealed && "is-revealed",
          )}
        >
          {fillers.map(({ label, count }) => (
            <li key={label}>
              <Badge variant="outline" size="2xl">
                {label}
                <span className="font-semibold tabular-nums">{count}</span>
              </Badge>
            </li>
          ))}
        </ul>
      )}

      <div className={cn("pt-16", heardRevealed && "is-revealed")}>
        <h3
          ref={heardRef}
          className="mb-8 text-center font-display text-heading-2 font-semibold tracking-[-1px]"
          data-reveal-child
          data-stagger-index="0"
        >
          What we heard
        </h3>
        <div data-reveal-child data-stagger-index="1">
          <Transcript analysis={analysis} />
        </div>
      </div>
    </>
  );
}

function MetricCard({
  index,
  icon,
  value,
  label,
  description,
}: {
  index: number;
  icon: LucideIcon;
  value: number;
  label: string;
  description: string;
}) {
  // Each card watches itself, so on a phone its number runs when it scrolls into view.
  const { ref, isRevealed } = useScrollReveal<HTMLDivElement>({
    threshold: 0.2,
    delay: CARDS_AFTER_MS,
  });
  const staggerMs = index * STAGGER_MS;

  return (
    <Card
      ref={ref}
      variant="feature"
      className={cn("reveal-unit", isRevealed && "is-revealed")}
      style={{ animationDelay: `${staggerMs}ms` }}
    >
      <IconBubble icon={icon} />
      <div className="flex flex-col gap-4">
        <h3 className="flex flex-col gap-1 font-display font-semibold tracking-[-1px]">
          <CountUp
            className="text-metric tabular-nums"
            value={value}
            run={isRevealed}
            delayMs={staggerMs}
          />
          <span className="text-heading-4 tracking-normal">{label}</span>
        </h3>
        <p className="text-paragraph-large text-foreground/80">{description}</p>
      </div>
    </Card>
  );
}

function Transcript({ analysis: { transcript, matches } }: { analysis: Analysis }) {
  return (
    <p className="rounded-2xl border border-border bg-background p-6 text-transcript">
      {matches.map(({ start, end }, i) => (
        <span key={start}>
          {transcript.slice(matches[i - 1]?.end ?? 0, start)}
          <mark className="rounded-md whitespace-nowrap bg-primary px-[7px] py-px text-primary-foreground">
            {transcript.slice(start, end)}
          </mark>
        </span>
      ))}
      {transcript.slice(matches.at(-1)?.end ?? 0)}
    </p>
  );
}
