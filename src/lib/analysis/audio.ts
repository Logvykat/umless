/** What Whisper expects: 16 kHz mono. */
export const SAMPLE_RATE = 16000;

const FRAME_SEC = 0.03;
const MIN_PAUSE_SEC = 1;
/** Whisper hears at most 30s at once. */
const MAX_PIECE_SEC = 28;
/** Look for a quiet moment to cut in the last seconds of a piece. */
const CUT_SEARCH_SEC = 6;

/** Decodes a recording. Resampling comes free with the context's sample rate. */
export async function decodeSpeech(
  audio: Blob,
  sampleRate = SAMPLE_RATE
): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, 1, sampleRate);
  const buffer = await context.decodeAudioData(await audio.arrayBuffer());
  const samples = buffer.getChannelData(0).slice();
  if (buffer.numberOfChannels > 1) {
    const right = buffer.getChannelData(1);
    for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] + right[i]) / 2;
  }
  return samples;
}

/** Loudness per frame, in dBFS. */
function loudness(samples: Float32Array) {
  const size = Math.round(FRAME_SEC * SAMPLE_RATE);
  const frames = new Float32Array(Math.floor(samples.length / size));
  for (let f = 0; f < frames.length; f++) {
    let sum = 0;
    for (let i = f * size; i < (f + 1) * size; i++) sum += samples[i] * samples[i];
    frames[f] = 10 * Math.log10(sum / size + 1e-10);
  }
  return frames;
}

function percentile(values: Float32Array, share: number) {
  const sorted = values.slice().sort();
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? -100;
}

/**
 * The level that tells speech from the room. It sits between the two, so it adapts
 * to both the place and the speaker.
 */
function speechThreshold(frames: Float32Array) {
  const voice = percentile(frames, 0.9);
  const room = percentile(frames, 0.05);
  return Math.max(room + 6, Math.min(voice - 22, room + (voice - room) * 0.4));
}

/** Roughly how long someone was actually speaking. */
export function measureSpeech(samples: Float32Array) {
  if (isSilent(samples)) return 0;
  const frames = loudness(samples);
  const threshold = speechThreshold(frames);
  return frames.filter((level) => level >= threshold).length * FRAME_SEC;
}

/**
 * Silences of a second or more between the first and last word.
 */
export function findPauses(samples: Float32Array): number[] {
  const frames = loudness(samples);
  const threshold = speechThreshold(frames);

  const pauses: number[] = [];
  let quiet = 0;
  let spoken = false;
  // Clicks and breaths shouldn't split a pause: sound counts after ~100ms.
  let loud = 0;
  for (const level of frames) {
    if (level < threshold) {
      quiet += 1 + (loud < 4 ? loud : 0);
      loud = 0;
      continue;
    }
    loud++;
    if (loud < 4) continue;
    const seconds = quiet * FRAME_SEC;
    if (spoken && seconds >= MIN_PAUSE_SEC) pauses.push(seconds);
    spoken = true;
    quiet = 0;
  }
  return pauses;
}

/** Loudness over time in 0–1 steps, from this take's room noise to its loudest speech. */
export function describeWaveform(samples: Float32Array, points = 400): number[] {
  const frames = loudness(samples);
  const floor = Math.max(percentile(frames, 0.05), percentile(frames, 0.98) - 45);
  const range = Math.max(percentile(frames, 0.98) - floor, 1);
  const count = Math.min(points, frames.length);
  return Array.from({ length: count }, (_, i) => {
    // Multiply first: dividing first rounds short takes into empty slices.
    const from = Math.floor((i * frames.length) / count);
    const to = Math.floor(((i + 1) * frames.length) / count);
    const mean = frames.slice(from, to).reduce((sum, v) => sum + v, 0) / (to - from);
    // Squared: speech varies little in dB, so this brings its rhythm out.
    return Math.min(1, Math.max(0, (mean - floor) / range)) ** 2;
  });
}

/** Splits speech at its quietest moments into pieces the model can take. */
export function splitSpeech(samples: Float32Array): Float32Array[] {
  const max = MAX_PIECE_SEC * SAMPLE_RATE;
  const step = SAMPLE_RATE / 10;
  const pieces: Float32Array[] = [];
  let from = 0;
  while (samples.length - from > max) {
    let cut = from + max;
    let lowest = Infinity;
    for (let at = from + max - CUT_SEARCH_SEC * SAMPLE_RATE; at < from + max; at += step) {
      let energy = 0;
      for (let i = at; i < at + step; i++) energy += samples[i] * samples[i];
      if (energy < lowest) {
        lowest = energy;
        cut = at + step / 2;
      }
    }
    pieces.push(samples.slice(from, cut));
    from = cut;
  }
  pieces.push(samples.slice(from));
  return pieces;
}

/** Whisper makes words up when given silence, so silent pieces never reach it. */
export function isSilent(samples: Float32Array) {
  return percentile(loudness(samples), 0.98) < -50;
}
