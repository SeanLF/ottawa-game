import type { Job } from "./fill.worker.ts";
import type { Put } from "./furnish.ts";
import type { Guest } from "./guests.ts";
import type { Plan } from "./plan.ts";
import type { Style } from "./style.ts";

const asked = <T>(job: Job): Promise<T> =>
  new Promise<T>((yes, no) => {
    const worker = new Worker(new URL("./fill.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }: MessageEvent<T>) => {
      worker.terminate();
      yes(data);
    });
    worker.addEventListener("error", (e) => {
      worker.terminate();
      no(new Error(e.message || "the worker that fills the hall did not load"));
    });
    worker.postMessage(job);
  });
export const lit = (plan: Plan, style: Style): Promise<Uint8Array<ArrayBuffer>> => asked({ job: "light", plan, style });
export const placed = (plan: Plan, puts: readonly Put[]): Promise<Guest[][]> => asked({ job: "guests", plan, puts });
