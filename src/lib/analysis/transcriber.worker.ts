import {
  AutoProcessor,
  AutoTokenizer,
  WhisperForConditionalGeneration,
  type Tensor,
} from "@huggingface/transformers";
import { isSilent, splitSpeech } from "./audio";
import { isStuck } from "./loops";

/**
 * Whisper, off the main thread. It runs entirely in the browser: the only network
 * traffic is the page fetching the model itself (~80 MB, then cached).
 */
const MODEL = "onnx-community/whisper-base.en_timestamped";

/**
 * On its own Whisper tidies hesitations away. An example that is full of them makes
 * it write them down: 5 of 7 caught instead of 0 in our test, none invented.
 */
const EXAMPLE =
  " Um, so, uh, I was, um, you know, like, uh, thinking. Uh, yeah, um, okay.";
const MAX_NEW_TOKENS = 200; // ample for 28s of speech; stops a runaway loop

export type TranscriberRequest =
  | { type: "load" }
  | { type: "transcribe"; job: number; samples: Float32Array }
  | { type: "cancel" };

export type TranscriberResponse =
  | { type: "loading"; progress: number }
  | { type: "ready" }
  /** `step` is the share one piece takes, so the page can move smoothly in between. */
  | { type: "progress"; job: number; progress: number; step: number }
  | { type: "done"; job: number; transcript: string }
  | { type: "error"; job: number | null; message: string };

const post = (message: TranscriberResponse) => self.postMessage(message);

let currentJob = 0;
let loading: ReturnType<typeof loadModel> | null = null;

async function loadModel() {
  const files = new Map<string, { loaded: number; total: number }>();
  const progress_callback = (info: {
    status: string;
    file?: string;
    loaded?: number;
    total?: number;
  }) => {
    // Small config files would make the percentage jump around.
    if (info.status !== "progress" || !info.file?.endsWith(".onnx") || !info.total) return;
    files.set(info.file, { loaded: info.loaded ?? 0, total: info.total });
    if (files.size < 2) return; // encoder + decoder: wait until both sizes are known
    let loaded = 0;
    let total = 0;
    for (const file of files.values()) {
      loaded += file.loaded;
      total += file.total;
    }
    post({ type: "loading", progress: loaded / total });
  };

  const [processor, tokenizer, model] = await Promise.all([
    AutoProcessor.from_pretrained(MODEL),
    AutoTokenizer.from_pretrained(MODEL),
    WhisperForConditionalGeneration.from_pretrained(MODEL, {
      dtype: "q8",
      device: "wasm",
      progress_callback,
    }),
  ]);
  const encode = (text: string): number[] =>
    tokenizer.encode(text, { add_special_tokens: false });
  const prompt = [
    ...encode("<|startofprev|>"),
    ...encode(EXAMPLE),
    ...encode("<|startoftranscript|>"),
    ...encode("<|notimestamps|>"),
  ];
  return { processor, tokenizer, model, prompt };
}

function load() {
  loading ??= loadModel().then(
    (loaded) => {
      post({ type: "ready" });
      return loaded;
    },
    (error) => {
      loading = null; // a later attempt may succeed
      throw error;
    }
  );
  return loading;
}

async function transcribe(job: number, samples: Float32Array) {
  const { processor, tokenizer, model, prompt } = await load();
  const pieces = splitSpeech(samples);
  const step = 1 / pieces.length;
  const texts: string[] = [];
  post({ type: "progress", job, progress: 0, step });
  for (const [i, piece] of pieces.entries()) {
    if (job !== currentJob) return;
    if (!isSilent(piece)) {
      const { input_features } = await processor(piece);
      const output = (await model.generate({
        inputs: input_features,
        decoder_input_ids: prompt,
        max_new_tokens: MAX_NEW_TOKENS,
      })) as Tensor;
      const ids = output.tolist()[0].slice(prompt.length);
      const text = tokenizer.decode(ids, { skip_special_tokens: true }).trim();
      if (!isStuck(text)) texts.push(text);
    }
    post({ type: "progress", job, progress: (i + 1) * step, step });
    // Lets a cancel message in between two pieces.
    await new Promise((resolve) => setTimeout(resolve));
  }
  if (job === currentJob) {
    post({ type: "done", job, transcript: texts.filter(Boolean).join(" ") });
  }
}

self.onmessage = ({ data }: MessageEvent<TranscriberRequest>) => {
  const fail = (job: number | null) => (error: unknown) =>
    post({ type: "error", job, message: error instanceof Error ? error.message : String(error) });

  if (data.type === "load") load().catch(fail(null));
  if (data.type === "cancel") currentJob = 0;
  if (data.type === "transcribe") {
    currentJob = data.job;
    transcribe(data.job, data.samples).catch(fail(data.job));
  }
};
