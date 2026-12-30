/**
 * Test copy of `src/lib/analysis/transcriber.worker.ts` for the MCP test: same model,
 * same example prompt. The library comes from a CDN, because an MCP view is one HTML file.
 */
import { splitSpeech } from "../src/lib/analysis/audio";

const LIBRARY = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0/dist/transformers.min.js";
const MODEL = "onnx-community/whisper-base.en_timestamped";
const EXAMPLE =
  " Um, so, uh, I was, um, you know, like, uh, thinking. Uh, yeah, um, okay.";

export type EngineEvent =
  | { type: "progress"; loaded: number }
  | { type: "loaded"; seconds: number }
  | { type: "done"; seconds: number; text: string };

export async function run(samples: Float32Array, emit: (event: EngineEvent) => void) {
  let start = performance.now();
  const seconds = () => (performance.now() - start) / 1000;
  const lib = await import(/* external */ LIBRARY);

  const files = new Map<string, number>();
  const progress_callback = (info: { status: string; file?: string; loaded?: number }) => {
    if (info.status !== "progress" || !info.file) return;
    files.set(info.file, info.loaded ?? 0);
    emit({ type: "progress", loaded: [...files.values()].reduce((a, b) => a + b, 0) });
  };
  const [processor, tokenizer, model] = await Promise.all([
    lib.AutoProcessor.from_pretrained(MODEL),
    lib.AutoTokenizer.from_pretrained(MODEL),
    lib.WhisperForConditionalGeneration.from_pretrained(MODEL, {
      dtype: "q8",
      device: "wasm",
      progress_callback,
    }),
  ]);
  emit({ type: "loaded", seconds: seconds() });

  start = performance.now();
  const encode = (text: string): number[] => tokenizer.encode(text, { add_special_tokens: false });
  const prompt = [
    ...encode("<|startofprev|>"),
    ...encode(EXAMPLE),
    ...encode("<|startoftranscript|>"),
    ...encode("<|notimestamps|>"),
  ];
  const texts: string[] = [];
  for (const piece of splitSpeech(samples)) {
    const { input_features } = await processor(piece);
    const output = await model.generate({
      inputs: input_features,
      decoder_input_ids: prompt,
      max_new_tokens: 200,
    });
    texts.push(
      tokenizer.decode(output.tolist()[0].slice(prompt.length), { skip_special_tokens: true }).trim()
    );
  }
  emit({ type: "done", seconds: seconds(), text: texts.join(" ") });
}
