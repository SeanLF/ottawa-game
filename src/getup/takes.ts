import { DataUtils } from "three";
import type { Sort } from "../physics/body.ts";
import { joined, type Take, type Takes, takesFrom } from "./getup.ts";

const FOLK = "/models/folk",
  ALL = "getup-1",
  HIS = "me-getup-1",
  MAN: Sort = "Male_Adult",
  known = new Map<Sort, Takes>();
let asked: Promise<void> | null = null,
  own: Takes | null = null;
const file = async (name: string): Promise<Response> => {
  const r = await fetch(`${FOLK}/${name}`);
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  return r;
};
const taught = async (name: string, sort: Sort): Promise<Takes> => {
  const [table, poses] = await Promise.all([
    file(`${name}.json`).then((r) => r.json() as Promise<{ fps: number; takes: Record<string, Take> }>),
    file(`${name}-${sort}.pose`).then((r) => r.arrayBuffer()),
  ]);
  return takesFrom(sort, table, Float32Array.from(new Uint16Array(poses), DataUtils.fromHalfFloat));
};
/** Fetches how grown people get up, and how he does. Only the page's own memory holds it: whoever gets up is drawn from a row that is written for him. */
export const learns = (): Promise<void> =>
  (asked ??= Promise.all([taught(ALL, MAN), taught(ALL, "Female_Adult"), taught(HIS, MAN)])
    .then(([men, women, his]) => {
      known.set(MAN, men).set("Female_Adult", women);
      own = joined(MAN, men, his);
    })
    .catch((e: unknown) => {
      asked = null;
      console.warn("nobody knows how to get up", String(e));
    }));
export const takesOf = (sort: Sort): Takes | null => known.get(sort) ?? null;
/** He himself, on the skeleton of a man: brisk ways of his own beside those of everybody. */
export const his = (): Takes | null => own;
