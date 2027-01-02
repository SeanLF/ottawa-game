import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Notice, View } from "../../base/contracts/view.ts";
import { logos } from "../../base/controls/gamepad-types.ts";
import { input } from "../../base/core/controls.ts";
import { onSay, see, show, store, tellDevice } from "../../base/core/ui-store.ts";
import { presses } from "./pressed.ts";

export const useView = <K extends keyof View>(k: K) => useSyncExternalStore(store.subscribe, () => see(k));
const inHand = (): Notice =>
  ({
    mouse: { symbol: "keyboard", says: input.mice() ? "Keyboard and mouse" : "Keyboard" },
    touch: { symbol: "hand.tap", says: "Touch" },
    pad: { symbol: logos[input.family()], says: input.pad() },
  })[input.device()];
tellDevice(inHand());
document.documentElement.dataset.device = input.device();
presses();
const by = (hand: "keys" | "hand") => {
  document.documentElement.dataset.by = hand;
};
addEventListener("keydown", () => by("keys"), true);
addEventListener("pointerdown", () => by("hand"), true);
addEventListener(
  "pointermove",
  (e) => {
    if ((e.movementX || e.movementY) && input.device() !== "pad") by("hand");
  },
  true,
);
input.heard(() => {
  const device = input.device();
  if (device !== see("device")) {
    show("device", device);
    show("tab", device === "pad" ? "pad" : "desk");
  }
  show("family", input.family());
  show("touchpad", input.touchpad());
  tellDevice(inHand());
  if (see("sheet") === "none" || see("sheet") === "world") show("keys", input.active);
  document.documentElement.dataset.device = device;
  if (device === "pad") by("keys");
});

export const live = new Map<string, HTMLElement | SVGSVGElement>();
export const bind = (name: string) => (e: HTMLElement | SVGSVGElement | null) => {
  if (e) live.set(name, e);
  else live.delete(name);
};
onSay((name, text) => {
  const e = live.get(name);
  if (e && e.textContent !== text) e.textContent = text;
});
export const useFrame = (job: (dt: number) => void) => {
  const now = useRef(job);
  useEffect(() => {
    now.current = job;
  });
  useEffect(() => {
    let frame = 0,
      before = performance.now();
    const loop = (time: number) => {
      now.current(Math.max(0, Math.min(0.05, (time - before) / 1000)));
      before = time;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);
};
