import type { Filled, Shelves, shelvesOf } from "./shelves.ts";

export const shelved = (...[list, plan, garden]: Parameters<typeof shelvesOf>): Promise<Shelves> =>
  new Promise<Shelves>((yes, no) => {
    const worker = new Worker(new URL("./shelves.worker.ts", import.meta.url), { type: "module" }),
      kinds: Shelves["kinds"] = new Map();
    worker.addEventListener("message", ({ data }: MessageEvent<Filled>) => {
      if ("banks" in data) {
        worker.terminate();
        yes({ kinds, banks: data.banks });
      } else {
        const had = kinds.get(data.id);
        if (had) had.push(...data.puts);
        else kinds.set(data.id, data.puts);
      }
    });
    worker.addEventListener("error", (e) => {
      worker.terminate();
      no(new Error(e.message || "the worker that fills the shops did not load"));
    });
    worker.postMessage([list, plan, garden]);
  });
