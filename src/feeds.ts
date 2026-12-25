import type { Live } from "./calendar";
import { PUBLIC } from "./ways.ts";

const KEEPS = 600e3;
let held: { until: number; sky: Promise<Live | null> } | null = null;
const json = async (url: string): Promise<unknown> => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json(); };
const direct = (): Promise<Live | null> => {
  if (held && Date.now() < held.until) return held.sky;
  const sky = import("./server/weather.ts").then(({ weather }) => weather(json));
  held = { until: Date.now() + KEEPS, sky };
  sky.catch(() => { held = null; });
  return sky;
};
/** What the weather office says about Ottawa now. It lets any page read it, so the public page asks it without a server between. */
export const weatherNow = (): Promise<Live | null> => (PUBLIC ? direct() : json("/weather") as Promise<Live | null>);
