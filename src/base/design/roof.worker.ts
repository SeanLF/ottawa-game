import { init } from "@matthewjacobson/str8";
import { type Ask, type Broken, plan } from "./roof-planner.ts";
import { lid, PLANNER } from "./wasm-memory-cap.ts";

lid(PLANNER);
const ready = init();
self.addEventListener("message", async ({ data }: MessageEvent<Ask>) => {
  try {
    await ready;
    const made = plan(data);
    postMessage(made, {
      transfer: [made.at, made.normal, made.face, made.kind, made.mid, made.index].map((a) => a.buffer as ArrayBuffer),
    });
  } catch (e) {
    postMessage({ key: data.key, broke: String(e) } satisfies Broken);
  }
});
