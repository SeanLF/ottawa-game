import type { Answer, Ask } from "./finder.worker.ts";

const ears = new Set<() => void>();
let worker: Worker | null = null, next: Ask | null = null, busy = false, answer: Answer | null = null;
const send = (): void => {
  if (busy || !next) return;
  if (!worker) {
    worker = new Worker(new URL("./finder.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }: MessageEvent<Answer>) => { busy = false; answer = data; ears.forEach((f) => { f(); }); send(); });
  }
  worker.postMessage(next);
  next = null;
  busy = true;
};
export const finding = {
  ask: ({ text, x, y, indoors }: Ask): void => { next = { text, x, y, indoors }; send(); },
  warm: (): void => { if (!worker) finding.ask({ text: "", x: 0, y: 0 }); },
  get: (): Answer | null => answer,
  on: (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; },
};
