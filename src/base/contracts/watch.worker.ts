import { faults } from "./answers.ts";

self.addEventListener("message", ({ data: { path, body } }: MessageEvent<{ path: string; body: ArrayBuffer }>) => {
  const wrong = faults(path, JSON.parse(new TextDecoder().decode(body)));
  if (wrong?.length) postMessage(`the answer to ${path} breaks its contract: ${wrong.join("; ")}`);
});
