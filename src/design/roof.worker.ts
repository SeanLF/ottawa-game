import { init } from "@matthewjacobson/str8";
import { lid, PLANNER } from "./lid";
import { type Ask, plan } from "./roofplan";

lid(PLANNER);
const ready = init();
self.addEventListener("message", async ({ data }: MessageEvent<Ask>) => {
  await ready;
  const made = plan(data);
  postMessage(made, { transfer: [made.at, made.normal, made.face, made.kind, made.mid, made.index].map((a) => a.buffer as ArrayBuffer) });
});
