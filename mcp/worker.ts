import { run } from "./engine";

self.onmessage = ({ data }: MessageEvent<Float32Array>) => {
  run(data, (event) => self.postMessage(event)).catch((error) =>
    self.postMessage({ type: "error", message: String(error) })
  );
};
self.postMessage({ type: "alive" });
