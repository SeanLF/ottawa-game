import { createStateStore } from "@json-render/core";
import { useSyncExternalStore } from "react";
import { type Control, input, type Source } from "../controls";

export type MapSize = "small" | "near" | "large";
export type StatsSize = "off" | "small" | "large";
export interface View { dream: number; source: Source; keys: readonly Control[]; map: MapSize; held: boolean; sheet: boolean; tab: Source; stats: StatsSize; place: string; hint: boolean; finding: boolean }
const start: View = { dream: 0, source: input.source, keys: input.active, map: "small", held: false, sheet: false, tab: "keyboard", stats: "off", place: "", hint: false, finding: false };
export const store = createStateStore({ ...start });
export const see = <K extends keyof View>(k: K) => store.get(`/${k}`) as View[K];
export const show = <K extends keyof View>(k: K, v: View[K]) => store.set(`/${k}`, v);
export const useView = <K extends keyof View>(k: K) => useSyncExternalStore(store.subscribe, () => see(k));
input.heard(() => { show("source", input.source); if (!see("sheet")) show("keys", input.active); show("tab", input.source); });

export const live = new Map<string, HTMLElement>();
export const bind = (name: string) => (e: HTMLElement | null) => { if (e) live.set(name, e); else live.delete(name); };
export const say = (name: string, text: string) => { const e = live.get(name); if (e && e.textContent !== text) e.textContent = text; };
