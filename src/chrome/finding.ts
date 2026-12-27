import type { Answer, Ask, More } from "./finder.worker.ts";
import { rowsOf, STALLED } from "./rooms.ts";

const ears = new Set<() => void>();
let worker: Worker | null = null,
  next: Ask | null = null,
  busy = false,
  answer: Answer | null = null;
/** The French book comes for the search as well: both names of a place find it, whichever language the page speaks. */
const more = async (): Promise<More> => {
  const book = await import("../shell/fr.json").then(
    (m): More["book"] => m.default,
    (e: unknown) => {
      console.warn("no French names to search", String(e));
      return {};
    },
  );
  return { rooms: rowsOf(book), stalled: STALLED, book };
};
const send = (): void => {
  if (busy || !next) return;
  if (!worker) {
    worker = new Worker(new URL("./finder.worker.ts", import.meta.url), { type: "module" });
    void more().then((all) => worker?.postMessage(all));
    worker.addEventListener("message", ({ data }: MessageEvent<Answer>) => {
      busy = false;
      answer = data;
      ears.forEach((f) => {
        f();
      });
      send();
    });
  }
  worker.postMessage(next);
  next = null;
  busy = true;
};
export const finding = {
  ask: ({ text, x, y, indoors, style }: Ask): void => {
    next = { text, x, y, indoors, style };
    send();
  },
  get: (): Answer | null => answer,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
};
