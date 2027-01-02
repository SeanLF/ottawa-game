import type { Plan } from "./plan.ts";

let next = 0;
export const planned = (path: string): Promise<Plan> =>
  new Promise<Plan>((yes, no) => {
    const id = (next += 1),
      worker = new Worker(new URL("./mall.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }: MessageEvent<{ id: number; plan?: Plan; error?: string }>) => {
      if (data.id !== id) return;
      worker.terminate();
      if (data.plan) yes(data.plan);
      else no(new Error(data.error ?? "no plan"));
    });
    worker.addEventListener("error", (e) => {
      worker.terminate();
      no(new Error(e.message || "the plan worker did not load"));
    });
    worker.postMessage({ id, path });
  });
