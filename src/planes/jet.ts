import { me } from "../core";
import { note } from "../chrome/view";
import { world } from "../world";
import type { Fly } from "../fly/flight.ts";
import { aloft, parked, type Run, stands } from "./run.ts";

/** An airliner on the ground. `mine`: he has had it, so it is no theft any more. */
export interface Parked { id: number; kind: number; coat: number; x: number; y: number; z: number; way: number; mine?: boolean; wreck?: boolean; /** The stand it came from. */ stand?: number }
interface Kind { says: string; /** Half its length, and how close he has to come. */ long: number; /** Where he sits: ahead and up from the ground, in metres. */ seat: readonly [number, number]; /** The door on the left. */ door: readonly [number, number] }
/** By the kinds of shapes.ts: the airliner and the one with propellers. */
export const KINDS: readonly Kind[] = [{ says: "jet", long: 18, seat: [16.3, 4.15], door: [13, 5] }, { says: "turboprop", long: 14.5, seat: [13, 3.3], door: [10, 4.5] }];
const REACH = 5, KEEPS = 4, SHOW = 2600, LEARNS = 6000, NEW: Parked = { id: -1, kind: 0, coat: 0.3, x: 0, y: 0, z: 0, way: 0, mine: true };
/** The one he has, those he could take, those he left behind and the stands that are empty since. `inside` while the camera is in the cockpit. */
export const jet: { now: Parked | null; run: Run; near: readonly Parked[]; left: Parked[]; gone: Set<number>; inside: boolean; /** How hard the engines work, 0 to 1. */ works: number } = { now: null, run: parked(0), near: [], left: [], gone: new Set(), inside: false, works: 0 };
let had: Fly = "arms", last = -1, tells = 0;
const says = (): string => KINDS[jet.now?.kind ?? 0].says;
/** The nearest one whose body he stands beside or under. */
const meant = (): Parked | null => {
  let best: Parked | null = null, least = Infinity;
  for (const p of [...jet.near, ...jet.left]) {
    if (p.wreck) continue;
    const dx = me.x - p.x, dy = me.y - p.y, c = Math.cos(p.way), s = Math.sin(p.way), along = dx * c + dy * s, far = Math.hypot(along - Math.max(-KINDS[p.kind].long, Math.min(KINDS[p.kind].long, along)), dy * c - dx * s);
    if (far < REACH && far < least) { best = p; least = far; }
  }
  return best;
};
const gets = (p: Parked, run: Run): void => {
  const { fly } = world.get();
  if (fly !== "jet") had = fly;
  jet.now = p;
  jet.run = run;
  world.set({ ride: "walk", fly: "jet" });
};
const lets = (): void => { jet.now = null; jet.works = 0; if (world.get().fly === "jet") world.set({ fly: had }); };
export const jets = {
  /** Up in the air at once, for whoever has the code that gives everything. */
  given: (face: number, lift: number): void => gets({ ...NEW }, aloft(face, lift)),
  hint: (): string | null => { if (jet.now) return stands(jet.run) && performance.now() > tells ? `Leave the ${says()}` : null; const p = meant(); return p && `Take the ${KINDS[p.kind].says}`; },
  /** The key for taking and leaving. Says whether it was somebody else's, and null when there is nothing here for it. */
  use: (free: (x: number, y: number) => boolean): "took" | "own" | null => {
    if (jet.now) { if (stands(jet.run)) jets.leaves(free); else note({ symbol: "", says: jet.run.down ? "Stop first" : "Land first" }, SHOW); return "own"; }
    const p = meant();
    if (!p) return null;
    if (p.id >= 0) jet.gone.add(p.id);
    jet.left = jet.left.filter((o) => o !== p);
    Object.assign(me, { x: p.x, y: p.y, lift: 0, look: p.way });
    gets({ ...p, ...(p.mine ? {} : { id: last -= 1, stand: p.id }), mine: true }, parked(p.way));
    tells = performance.now() + LEARNS;
    note({ symbol: "", says: "Back out first, then a long run. Look up to climb" }, LEARNS);
    return p.mine ? "own" : "took";
  },
  /** It stays where it is, and he stands beside the door. */
  leaves: (free: (x: number, y: number) => boolean, wreck = false): void => {
    const p = jet.now;
    if (!p) return;
    const { x, y } = me, { face } = jet.run, c = Math.cos(face), s = Math.sin(face), [ahead, aside] = KINDS[p.kind].door;
    jet.left = [...jet.left, { ...p, x, y, way: face, wreck }].slice(-KEEPS);
    const at = [[ahead, aside], [ahead, -aside], [-ahead, aside], [-ahead, -aside], [0, 0]].map(([a, b]) => ({ x: x + c * a - s * b, y: y + s * a + c * b })).find((q) => free(q.x, q.y));
    if (at) Object.assign(me, at);
    lets();
  },
  /** He is gone from it all at once, somewhere else or on something else. What still flies is back on its stand. */
  drops: (free: (x: number, y: number) => boolean): void => { if (!jet.now) return; if (jet.run.down) { const { x, y } = me; jets.leaves(free); Object.assign(me, { x, y }); } else { if (jet.now.stand !== undefined) jet.gone.delete(jet.now.stand); lets(); } },
  /** Nothing is left of it, for it lies in the river. */
  sinks: lets,
  says,
};
if (world.get().fly === "jet") world.set({ fly: "arms" });
