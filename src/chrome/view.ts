import { createStateStore } from "@json-render/core";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { type Control, type Device, input } from "../controls";

export type MapSize = "small" | "near" | "large";
export type StatsSize = "off" | "small" | "large";
export type SheetName = "none" | "help" | "world";
export interface View { dream: number; device: Device; keys: readonly Control[]; map: MapSize; held: boolean; sheet: SheetName; row: string; tab: "desk" | "pad"; stats: StatsSize; place: string; hint: boolean; finding: boolean }
const start: View = { dream: 0, device: input.device(), keys: input.active, map: "small", held: false, sheet: "none", row: "", tab: "desk", stats: "off", place: "", hint: false, finding: false };
export const store = createStateStore({ ...start });
export const see = <K extends keyof View>(k: K) => store.get(`/${k}`) as View[K];
export const show = <K extends keyof View>(k: K, v: View[K]) => store.set(`/${k}`, v);
export const useView = <K extends keyof View>(k: K) => useSyncExternalStore(store.subscribe, () => see(k));
document.documentElement.dataset.device = input.device();
input.heard(() => {
  const device = input.device();
  if (device !== see("device")) { show("device", device); show("tab", device === "pad" ? "pad" : "desk"); }
  if (see("sheet") !== "help") show("keys", input.active);
  document.documentElement.dataset.device = device;
});

export const live = new Map<string, HTMLElement>();
export const bind = (name: string) => (e: HTMLElement | null) => { if (e) live.set(name, e); else live.delete(name); };
export const say = (name: string, text: string) => { const e = live.get(name); if (e && e.textContent !== text) e.textContent = text; };
export const useFrame = (job: (dt: number) => void) => {
  const now = useRef(job);
  useEffect(() => { now.current = job; });
  useEffect(() => {
    let frame = 0, before = performance.now();
    const loop = (time: number) => { now.current(Math.max(0, Math.min(0.05, (time - before) / 1000))); before = time; frame = requestAnimationFrame(loop); };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);
};
