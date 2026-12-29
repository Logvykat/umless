const MIN_WORDS = 12;
/** Half a minute of real speech stays above 0.5, even with plenty of ums. */
const MIN_VARIETY = 0.3;

/**
 * Faced with speech it can't follow, Whisper sometimes gets stuck and repeats itself
 * ("um, you know, um, you know, …"). That text says nothing about the speaker.
 */
export function isStuck(text: string) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}'’]+/gu) ?? [];
  return words.length >= MIN_WORDS && new Set(words).size / words.length < MIN_VARIETY;
}
