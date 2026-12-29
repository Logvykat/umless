import { SAMPLE_RATE, describeWaveform, findPauses } from "./audio";
import { countFillers, findFillers, type FillerMatch } from "./fillers";

export interface Analysis {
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

export function analyseSpeech(transcript: string, samples: Float32Array): Analysis {
  const matches = findFillers(transcript);
  const pauses = findPauses(samples);
  const minutes = samples.length / SAMPLE_RATE / 60;
  const wordCount = transcript.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  return {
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
