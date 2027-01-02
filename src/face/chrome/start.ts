import "../../base/contracts/watch";
import { mount } from "../page/chrome";
import { cover } from "../loading-cover";
import { see, show } from "../../base/core/view.ts";

mount();
if (see("sizing"))
  await new Promise<void>((shown) => {
    requestAnimationFrame(() => requestAnimationFrame(() => shown()));
  });
import("../../main").catch((e: unknown) => {
  console.error("no city", e);
  show("broken", true);
  cover.broken();
});
