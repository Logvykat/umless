import { SAMPLE_RATE, describeWaveform, findPauses, measureSpeech } from "./audio";
import { countFillers, findFillers, type FillerMatch } from "./fillers";

/**
 * - `silent`: nobody seems to have spoken.
 * - `unclear`: someone spoke, but hardly any English came out. Usually it's another
 *   language: the model only knows English and returns next to nothing.
 */
export type Outcome = "ok" | "silent" | "unclear";

/** Even slow, halting speakers stay well above this while they're actually speaking. */
const MIN_WORDS_PER_SPOKEN_MINUTE = 45;

export interface Analysis {
  outcome: Outcome;
  transcript: string;
  matches: FillerMatch[];
  /** Descending by count. */
  fillers: { label: string; count: number }[];
  minutes: number;
  wordCount: number;
  wordsPerMinute: number;
  pauseCount: number;
  longestPauseSec: number;
  /** Loudness over time, 0–1. */
  waveform: number[];
}

export function analyseSpeech(heard: string, samples: Float32Array): Analysis {
  // Whisper describes sounds it can't write down, e.g. "(speaking in foreign language)".
  const transcript = heard.replace(/\([^)]*\)|\[[^\]]*\]|[♪♫]/g, "").replace(/\s+/g, " ").trim();
  const matches = findFillers(transcript);
  const pauses = findPauses(samples);
  const minutes = samples.length / SAMPLE_RATE / 60;
  const wordCount = transcript.match(/[\p{Script=Latin}\p{N}]+(?:['’-][\p{Script=Latin}\p{N}]+)*/gu)?.length ?? 0;
  const spokenSec = measureSpeech(samples);
  let outcome: Outcome = "ok";
  if (spokenSec < 0.5) outcome = "silent";
  else if (wordCount < (spokenSec / 60) * MIN_WORDS_PER_SPOKEN_MINUTE || wordCount === 0) {
    outcome = "unclear";
  }

  return {
    outcome,
    transcript,
    matches,
    fillers: countFillers(matches),
    minutes,
    wordCount,
    wordsPerMinute: minutes > 0 ? Math.round(wordCount / minutes) : 0,
    pauseCount: pauses.length,
    longestPauseSec: Math.max(0, ...pauses),
    waveform: describeWaveform(samples),
  };
}
