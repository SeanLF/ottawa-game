import type { Put } from "./furnish.ts";
import { placing } from "./guests.ts";
import { ceiling } from "./lamps.ts";
import { painted } from "./lightmap.ts";
import type { Plan } from "./plan.ts";
import { atOnce } from "./run-generator.ts";
import type { Style } from "./style.ts";

export type Job = { job: "light"; plan: Plan; style: Style } | { job: "guests"; plan: Plan; puts: readonly Put[] };

self.addEventListener("message", ({ data }: MessageEvent<Job>) => {
  const { plan } = data;
  if (data.job === "guests") {
    postMessage(plan.stories.map((s) => atOnce(placing(s, data.puts, plan))));
    return;
  }
  const map = painted(plan, data.style, new Map(plan.stories.map((s) => [s.level, ceiling(s, plan)])));
  postMessage(map, { transfer: [map.buffer] });
});
