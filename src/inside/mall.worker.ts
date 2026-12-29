import { whole } from "./mall.ts";
import type { Plan } from "./plan.ts";

interface Asked {
  id: number;
  path: string;
}
interface Made {
  id: number;
  plan?: Plan;
  error?: string;
}
self.addEventListener("message", ({ data: { id, path } }: MessageEvent<Asked>) => {
  void fetch(path, { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error(`${path} ${r.status}`);
      return r.json() as Promise<Plan>;
    })
    .then((plan) => postMessage({ id, plan: whole(plan) } satisfies Made))
    .catch((e: unknown) => postMessage({ id, error: String(e) } satisfies Made));
});
