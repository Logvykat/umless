/**
 * MCP test view: what does this chat app allow? Mic, WebAssembly, workers, the model's
 * download, and Whisper itself. Every check reports its raw error, so a "no" tells us why.
 * The recording never leaves this frame; only the report does, and only on a click.
 */
import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { decodeSpeech } from "../src/lib/analysis/audio";
import { countFillers, findFillers } from "../src/lib/analysis/fillers";
import { run, type EngineEvent } from "./engine";

declare const WORKER_CODE: string;
const RECORD_SEC = 10;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const report = new Map<string, string>();

function show(name: string, state: "ok" | "no" | "wait" | "info", detail: string) {
  const id = `row-${name.replace(/\W/g, "")}`;
  let row = document.getElementById(id);
  if (!row) {
    row = document.createElement("li");
    row.id = id;
    $("rows").append(row);
  }
  const mark = { ok: "✓", no: "✕", wait: "…", info: "·" }[state];
  row.className = state;
  row.textContent = `${mark} ${name}: ${detail}`;
  report.set(name, `${{ ok: "PASS", no: "FAIL", wait: "UNFINISHED", info: "INFO" }[state]} ${detail}`);
}

const reason = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

async function check(name: string, test: () => Promise<string> | string) {
  show(name, "wait", "checking");
  try {
    show(name, "ok", await test());
    return true;
  } catch (error) {
    show(name, "no", reason(error));
    return false;
  }
}

const blocked = new Set<string>();
document.addEventListener("securitypolicyviolation", (event) => {
  blocked.add(`${event.effectiveDirective} ${event.blockedURI}`);
  show("Blocked by the sandbox", "info", [...blocked].join(", "));
});

function startWorker(): Promise<Worker> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([WORKER_CODE], { type: "text/javascript" }));
    const worker = new Worker(url, { type: "module" });
    const timer = setTimeout(() => reject(new Error("no answer in 5s")), 5000);
    worker.onmessage = () => {
      clearTimeout(timer);
      resolve(worker);
    };
    worker.onerror = (event) => {
      clearTimeout(timer);
      reject(new Error(event.message || "worker refused"));
    };
  });
}

async function record(): Promise<Float32Array> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("getUserMedia is missing");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  try {
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    const stopped = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    for (let left = RECORD_SEC; left > 0; left--) {
      show("Microphone", "wait", `recording, ${left}s left. Read the sentence above`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    recorder.stop();
    await stopped;
    return await decodeSpeech(new Blob(chunks, { type: recorder.mimeType }));
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

/** Quiet noise, so Whisper's speed can still be measured without a mic. */
const noise = () => Float32Array.from({ length: 16000 * RECORD_SEC }, () => (Math.random() - 0.5) / 50);

let worker: Worker | null = null;

async function environment() {
  await check("WebAssembly", async () => {
    await WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]));
    return "allowed";
  });
  await check("Background worker", async () => {
    worker = await startWorker();
    return "allowed";
  });
  await check("Model server", async () => {
    const response = await fetch(
      "https://huggingface.co/onnx-community/whisper-base.en_timestamped/resolve/main/config.json"
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return "reachable";
  });
  await check("Keeps the model for next time", async () => {
    await caches.open("umless-mcp-test");
    return "browser cache available";
  });
}

async function whisper(samples: Float32Array, heard: boolean) {
  const start = performance.now();
  show("Whisper", "wait", "loading, about 80 MB");
  await new Promise<void>((resolve) => {
    let failed = false;
    const fail = (message: string) => {
      failed = true;
      show("Whisper", "no", message);
      resolve();
    };
    const onEvent = (event: EngineEvent | { type: "error"; message: string }) => {
      if (failed) return; // other downloads may still report after one has failed
      if (event.type === "progress") {
        show("Whisper", "wait", `loading, ${Math.round(event.loaded / 1e6)} MB`);
      } else if (event.type === "loaded") {
        show("Whisper", "wait", `loaded in ${event.seconds.toFixed(1)}s, listening`);
        show("Whisper load time", "info", `${event.seconds.toFixed(1)}s`);
      } else if (event.type === "done") {
        const where = worker ? "in the background" : "on the main thread";
        show("Whisper", "ok", `${RECORD_SEC}s of audio took ${event.seconds.toFixed(1)}s, ${where}`);
        if (heard) {
          const fillers = countFillers(findFillers(event.text));
          show("It heard", "info", `"${event.text}"`);
          show("Fillers", "info", fillers.map((f) => `${f.label} ×${f.count}`).join(", ") || "none");
        }
        resolve();
      } else fail(event.message);
    };
    if (worker) {
      worker.onmessage = ({ data }) => onEvent(data);
      worker.onerror = (event) => fail(event.message || "worker failed");
      worker.postMessage(samples);
    } else run(samples, onEvent).catch((error) => fail(reason(error)));
  });
  show("Total after recording", "info", `${((performance.now() - start) / 1000).toFixed(1)}s`);
}

async function main() {
  const app = new App({ name: "Umless MCP test", version: "0.1.0" });
  await app.connect();

  const host = app.getHostVersion();
  const granted = app.getHostCapabilities()?.sandbox?.permissions;
  const policy = (document as unknown as { featurePolicy?: { allowsFeature(f: string): boolean } })
    .featurePolicy;
  show("Chat app", "info", `${host?.name ?? "unknown"} ${host?.version ?? ""}, ${app.getHostContext()?.platform ?? "platform unknown"}`);
  show("Mic, says the chat app", "info", granted ? (granted.microphone ? "granted" : "not granted") : "doesn't say");
  show("Mic, says the browser", "info", policy ? (policy.allowsFeature("microphone") ? "allowed in this frame" : "blocked in this frame") : "doesn't say");
  show("Browser", "info", navigator.userAgent);
  await environment();

  const start = $<HTMLButtonElement>("start");
  start.disabled = false;
  start.onclick = async () => {
    start.disabled = true;
    let samples: Float32Array | null = null;
    await check("Microphone", async () => {
      samples = await record();
      const peak = (samples as Float32Array).reduce((max, s) => Math.max(max, Math.abs(s)), 0);
      if (peak < 0.005) throw new Error("recorded, but only silence");
      return `recorded ${(samples.length / 16000).toFixed(1)}s`;
    });
    await whisper(samples ?? noise(), samples !== null);
    // A worker that has run once keeps the model; a second run would measure nothing new.
    start.textContent = "Done";
    $<HTMLButtonElement>("send").disabled = false;
  };

  $<HTMLButtonElement>("send").onclick = async () => {
    const text = [...report].map(([name, value]) => `- ${name}: ${value}`).join("\n");
    await check("Send to chat", async () => {
      const { isError } = await app.sendMessage({
        role: "user",
        content: [{ type: "text", text: `Umless MCP test report:\n${text}` }],
      });
      if (isError) throw new Error("the chat app refused");
      return "sent";
    });
  };
  $<HTMLButtonElement>("open").onclick = () =>
    check("Open Umless in a tab", async () => {
      const { isError } = await app.openLink({ url: "https://umless.vercel.app" });
      if (isError) throw new Error("the chat app refused");
      return "opened";
    });
}

main().catch((error) => show("Connection to the chat", "no", reason(error)));
