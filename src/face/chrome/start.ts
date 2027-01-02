import "../../base/contracts/watch.ts";
import { see, show } from "../../base/core/view.ts";
import { cover } from "../loading-cover/index.ts";
import { mount } from "../page/chrome.tsx";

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
