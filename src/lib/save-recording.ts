import { decodeSpeech } from "./analysis/audio";

/** Plenty for a voice, and half the size of a full-quality file (~3 MB a minute). */
const SAMPLE_RATE = 24000;

/** 16-bit mono WAV. */
function encodeWav(samples: Float32Array, sampleRate: number) {
  const bytes = samples.length * 2;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const text = (at: number, value: string) =>
    Array.from(value).forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));

  text(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); // format chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // channels
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // bytes per second
  view.setUint16(32, 2, true); // bytes per sample
  view.setUint16(34, 16, true); // bits per sample
  text(36, "data");
  view.setUint32(40, bytes, true);
  samples.forEach((sample, i) => {
    const clipped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, clipped * 0x7fff, true);
  });
  return new Blob([view], { type: "audio/wav" });
}

/** umless-2026-12-29-21-14.wav, in local time */
function fileName(date: Date) {
  const parts = [
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
  ];
  return `umless-${parts.map((part) => String(part).padStart(2, "0")).join("-")}.wav`;
}

/**
 * Saves the take as a WAV. Chrome records WebM, which QuickTime can't open and which
 * doesn't know its own length; a WAV plays anywhere.
 */
export async function saveRecording(takeUrl: string) {
  const take = await (await fetch(takeUrl)).blob();
  const wav = encodeWav(await decodeSpeech(take, SAMPLE_RATE), SAMPLE_RATE);
  const url = URL.createObjectURL(wav);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName(new Date());
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // the browser may still be reading it
}
