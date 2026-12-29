"use client";

import { CircleGauge, MessageSquare, PauseCircle, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { Analysis } from "@/lib/analysis";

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

export function Results({
  analysis,
  children,
}: {
  analysis: Analysis;
  /** The player row, right under the heading. */
  children: React.ReactNode;
}) {
  const { wordCount } = analysis;
  return (
    <section className="is-revealed mx-auto w-full max-w-[1100px]">
      <h2
        className="mb-12 text-center font-display text-heading-2 font-semibold tracking-[-1px]"
        data-reveal-child
        data-stagger-index="0"
      >
        The honest playback
      </h2>

      <div className="mb-8" data-reveal-child data-stagger-index="1">
        {children}
      </div>

      {wordCount === 0 ? (
        <p
          className="py-16 text-center text-paragraph-large text-muted-foreground"
          data-reveal-child
          data-stagger-index="2"
        >
          We couldn&apos;t hear any words in this take.
        </p>
      ) : (
        <Findings analysis={analysis} />
      )}
    </section>
  );
}

function Findings({ analysis }: { analysis: Analysis }) {
  const { fillers, wordsPerMinute, pauseCount } = analysis;
  const total = fillers.reduce((sum, { count }) => sum + count, 0);

  return (
    <>
      <div className="mb-8 grid grid-cols-1 gap-8 md:grid-cols-3">
        <MetricCard
          index={2}
          icon={CircleGauge}
          value={wordsPerMinute}
          label={`${plural(wordsPerMinute, "word")} a minute`}
          description={describePace(wordsPerMinute)}
        />
        <MetricCard
          index={3}
          icon={MessageSquare}
          value={total}
          label={`filler ${plural(total, "word")}`}
          description={describeFillers(analysis, total)}
        />
        <MetricCard
          index={4}
          icon={PauseCircle}
          value={pauseCount}
          label={plural(pauseCount, "pause")}
          description={describePauses(analysis)}
        />
      </div>

      {total > 0 && (
        <ul
          aria-label="Filler words, most frequent first"
          className="mb-8 flex flex-wrap justify-center gap-md"
          data-reveal-child
          data-stagger-index="5"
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

      <div className="mx-auto max-w-[820px] pt-8" data-reveal-child data-stagger-index="6">
        <h3 className="mb-8 text-center font-display text-heading-3 font-semibold tracking-[-1px]">
          What we heard
        </h3>
        <Transcript analysis={analysis} />
        <p className="mt-4 text-center text-paragraph-small text-balance text-muted-foreground">
          Written down by Whisper, right in your browser. It can mishear a word or miss
          a filler.
        </p>
      </div>
    </>
  );
}

function MetricCard({
  index,
  icon: Icon,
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
  return (
    <Card variant="feature" data-reveal-child data-stagger-index={index}>
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-background shadow-sm-soft">
        <Icon className="size-6 text-foreground" strokeWidth={1.5} />
      </div>
      <div className="flex flex-col gap-4">
        <h3 className="flex flex-col gap-1 font-display font-semibold tracking-[-1px]">
          <span className="text-heading-2 tabular-nums">{value}</span>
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
