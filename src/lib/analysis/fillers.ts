export interface FillerMatch {
  label: string;
  start: number;
  end: number;
}

/**
 * Words that are only sometimes fillers are matched narrowly: missing a "like" is
 * better than accusing someone of a filler in "I like cooking".
 */
const RULES: { label: string; pattern: RegExp }[] = [
  // One label on purpose: people (and Whisper) don't reliably tell these apart.
  { label: "um / uh", pattern: /\b(?:u+m+|u+h+m*(?!-huh)|e+r+m*|h+m+|m{2,})\b/gi },
  { label: "you know", pattern: /(?<!\b(?:do|did|don't|didn't|if|as|that|what|when|until|once|before|because|since|should|could|would|might|may|will|all|people|someone|let|than)\s)\byou know\b(?!\s+(?:what|how|that|who|where|when|why|which|if|the|a|an|my|your|his|her|their|our|this|these|those|it|me|him|them|about|nothing|something|anything|everything)\b)/gi },
  { label: "I mean", pattern: /(?<!\b(?:what|which|thing|do|did|that|if)\s)\bI mean\b(?!\s+(?:it[.!?]|to\b|business\b|what\b))/gi },
  // "…, like, …" and "were like saying", but not "I like", "like this" or "fruit, like apples".
  { label: "like", pattern: /(?<!\b(?:it|that|this|they|look|looks|looked|feel|feels|felt|sound|sounds|sounded|taste|tastes)\s)\blike(?=,)|(?<=(?:\b(?:am|is|are|was|were|been)|['’](?:s|re|m))\s)like(?=\s+\w+ing\b)/gi },
  { label: "basically", pattern: /\bbasically\b/gi },
  { label: "actually", pattern: /\bactually\b/gi },
  { label: "literally", pattern: /\bliterally\b/gi },
  { label: "kind of", pattern: /(?<!\b(?:a|an|the|this|that|these|those|what|which|some|any|every|each|same|one|other|another|no|right|new|certain|different|special|my|your|our)\s)\bkind of\b/gi },
  { label: "sort of", pattern: /(?<!\b(?:a|an|the|this|that|these|those|what|which|some|any|every|each|same|one|other|another|no|right|new|certain|different|special|my|your|our)\s)\bsort of\b/gi },
  { label: "so", pattern: /(?<=^|[.!?…]\s+)so(?=,)/gi },
  { label: "right?", pattern: /(?<=,\s)right(?=\?)/gi },
];

export function findFillers(text: string): FillerMatch[] {
  return RULES.flatMap(({ label, pattern }) =>
    Array.from(text.matchAll(pattern), (match) => ({
      label,
      start: match.index,
      end: match.index + match[0].length,
    }))
  ).sort((a, b) => a.start - b.start);
}

/** Most frequent first; ties keep the order they were first said in. */
export function countFillers(matches: FillerMatch[]) {
  const counts = new Map<string, number>();
  for (const { label } of matches) counts.set(label, (counts.get(label) ?? 0) + 1);
  return Array.from(counts, ([label, count]) => ({ label, count })).sort(
    (a, b) => b.count - a.count
  );
}
