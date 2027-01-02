import "../../base/contracts/watch.ts";
import { see, show } from "../../base/core/ui-store.ts";
import { mount } from "../browser-page/hud-mount.tsx";
import { cover } from "../loading-screen/index.ts";

mount();
if (see("sizing"))
  await new Promise<void>((shown) => {
    requestAnimationFrame(() => requestAnimationFrame(() => shown()));
  });
import("../../main.ts").catch((e: unknown) => {
  console.error("no city", e);
  show("broken", true);
  cover.broken();
});
