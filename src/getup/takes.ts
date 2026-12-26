import { DataUtils } from "three";
import type { Sort } from "../physics/body.ts";
import { type Take, type Takes, takesFrom } from "./getup.ts";

const NAME = "/models/folk/getup-1", known = new Map<Sort, Takes>();
let asked: Promise<void> | null = null;
const file = async (url: string): Promise<Response> => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return r; };
/** Fetches how grown people get up. Only the page's own memory holds it: whoever gets up is drawn from a row that is written for him. */
export const learns = (): Promise<void> => (asked ??= (async () => {
  const table = await (await file(`${NAME}.json`)).json() as { fps: number; takes: Record<string, Take> };
  for (const sort of ["Male_Adult", "Female_Adult"] as const) known.set(sort, takesFrom(sort, table, Float32Array.from(new Uint16Array(await (await file(`${NAME}-${sort}.pose`)).arrayBuffer()), DataUtils.fromHalfFloat)));
})().catch((e: unknown) => { asked = null; console.warn("nobody knows how to get up", String(e)); }));
export const takesOf = (sort: Sort): Takes | null => known.get(sort) ?? null;
