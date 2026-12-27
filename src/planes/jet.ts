import { me } from "../core/core";
import { alarm } from "../traffic/alarm.ts";
import { note } from "../chrome/view";
import { happen } from "../core/happens.ts";
import { world } from "../core/world";
import type { Box } from "../core/room";
import type { Fly } from "../fly/flight.ts";
import { type Alone, alone } from "./alone.ts";
import { type Blast, type Flames, type Into, sizeOf, type Soot } from "./blast.ts";
import { FIGHTER, HELI, KINDS, offPlane, REACH } from "./hull.ts";
import { aloft, parked, type Run, stands } from "./run.ts";
import { atBridge, atPlane, dented, exits, PARTS, type Part, type Solid } from "./taxi.ts";
import { sounds } from "../games/sounds.ts";

/** An airliner on the ground. `mine`: he has had it, so it is no theft any more. */
export interface Parked {
  id: number;
  kind: number;
  coat: number;
  x: number;
  y: number;
  z: number;
  way: number;
  mine?: boolean;
  wreck?: boolean /** How much of a wreck still burns, from 1 to 0. */;
  burns?: number /** It is taking off or has just landed: solid, but too fast to get in. */;
  rolls?: boolean /** The stand it came from. */;
  stand?: number /** How broken it is, from 0 to 1. */;
  harm?: number /** On a roof, so many metres over the ground. */;
  perch?: number /** Which parts have dents: 1, 2, 4 and 8 in the order of `PARTS`. */;
  marks?: number;
}
/** A plane that he jumped out of. `tops`: the highest thing at a place, from the sea up. */
export interface Empty extends Alone {
  id: number;
  kind: number;
  coat: number;
  marks?: number /** It was shot at. */;
  smokes?: boolean /** It was not his. */;
  others?: boolean;
  tops: (x: number, y: number) => number | null;
}
/** Somebody else's in the air that comes because of him: the police, or the Air Force. `z` from the sea up. */
export interface Guest {
  id: number;
  kind: number;
  x: number;
  y: number;
  z: number;
  way: number;
  pitch: number;
  bank: number;
  speed: number;
  flies: boolean;
  smokes?: boolean;
}
/** Where one went into the water, and since when. */
export interface Fumes {
  x: number;
  y: number;
  z: number;
  t: number;
}
/** The middle of the airport. */
export const FIELD = [2060, -10924] as const;
/** From here on it smokes. */
export const SMOKY = 0.5;
const KEEPS = 4,
  /** So many fly on without anybody. */ EMPTIES = 10,
  SHOW = 2600,
  LEARNS = 6000,
  NEW: Parked = { id: -1, kind: 0, coat: 0.3, x: 0, y: 0, z: 0, way: 0, mine: true };
/** The one he has, those he could take, those he left behind and the stands that are empty since. `inside` while the camera is in the cockpit. */
export const jet: {
  now: Parked | null;
  run: Run;
  near: readonly Parked[];
  left: Parked[];
  gone: Set<number>;
  inside: boolean;
  empty: Empty[];
  fumes: Fumes[];
  blasts: Blast[];
  soots: Soot[] /** The rides that burn. */;
  flames: Flames[] /** Who follows him in the air. */;
  guests: Guest[] /** How hard the engines work, 0 to 1. */;
  works: number;
} = {
  now: null,
  run: parked(0),
  near: [],
  left: [],
  gone: new Set(),
  inside: false,
  empty: [],
  fumes: [],
  blasts: [],
  soots: [],
  flames: [],
  guests: [],
  works: 0,
};
let had: Fly = "arms",
  last = -1,
  tells = 0;
const says = (): string => KINDS[jet.now?.kind ?? 0].says;
const STOREY = 3,
  NEAR = 40,
  BESIDE = 45,
  { play, rush, tone } = sounds();
const knock = (much: number): void =>
  play((c) => {
    tone(c, 0.7 * much, 0.4, 88, 30, "sine");
    rush(c, 0.5 * much, 0.35, 1900, 240);
    rush(c, 0.22 * much, 0.7, 3200, 900, undefined, 0.06, "bandpass");
  });
/** The nearest one whose body or wing he stands beside or under. */
const meant = (): Parked | null => {
  let best: Parked | null = null,
    least = Infinity;
  /** Only a helicopter can stand on a roof, and he has to be up there too. */
  const level = (p: Parked): boolean => Math.abs(me.lift - (p.perch ?? 0)) < STOREY;
  for (const p of [...jet.near, ...jet.left]) {
    if (p.wreck || p.rolls || !level(p)) continue;
    const dx = me.x - p.x,
      dy = me.y - p.y,
      c = Math.cos(p.way),
      s = Math.sin(p.way),
      far = offPlane(p.kind, dx * c + dy * s, dy * c - dx * s);
    if (far < REACH && far < least) {
      best = p;
      least = far;
    }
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
const lets = (): void => {
  jet.now = null;
  jet.works = 0;
  if (world.get().fly === "jet") world.set({ fly: had });
};
export const jets = {
  /** What of the planes near him he cannot walk through. */
  solid: (): Box[] =>
    [...jet.near, ...jet.left]
      .filter((p) => Math.abs(p.x - me.x) < NEAR && Math.abs(p.y - me.y) < NEAR)
      .flatMap((p) => {
        const c = Math.cos(p.way),
          s = Math.sin(p.way);
        return KINDS[p.kind].low.map(([a, b, half, wide]) => ({
          x: p.x + c * a - s * b,
          y: p.y + s * a + c * b,
          dx: c,
          dy: s,
          front: half,
          rear: -half,
          wide,
        }));
      }),
  /** Everything that a plane can run into: `walls`, the bridges at the terminal and the other planes. */
  blocks: (walls: Solid): Solid => {
    const own = jet.now,
      others = [...jet.near, ...jet.left]
        .filter((p) => p !== own && p.id !== own?.stand && Math.hypot(p.x - me.x, p.y - me.y) < BESIDE)
        .map(atPlane);
    return (x, y, high, round) =>
      walls(x, y, high, round) || atBridge(x, y, high, round) || others.some((is) => is(x, y, high, round));
  },
  /** It has touched something at a speed. Says whether that was the end of it. */
  touched: (part: Part, v: number): boolean => {
    const p = jet.now,
      had = p?.harm ?? 0,
      harm = dented(had, v);
    if (!p || harm === had) return false;
    jet.now = { ...p, harm, marks: (p.marks ?? 0) | (1 << PARTS.indexOf(part)) };
    knock(Math.min(1, 0.3 + Math.abs(v) / 20));
    if (harm < 1)
      note({ symbol: "", says: `A dent in the ${p.kind >= HELI && part.endsWith("wing") ? "rotor" : part}` }, SHOW);
    return harm >= 1;
  },
  /** Shots have met it in the air. With 1 its engine is dead: it still glides, and he can land it or jump. */
  worn: (much: number): void => {
    const p = jet.now;
    if (!p) return;
    const harm = Math.min(1, (p.harm ?? 0) + much);
    jet.now = { ...p, harm, marks: (p.marks ?? 0) | (1 << (Math.floor(harm * 7) % PARTS.length)) };
    knock(0.9);
    note(
      { symbol: "", says: harm < 1 ? "You are hit" : "The engine is dead. Jump out, or glide down" },
      harm < 1 ? SHOW : LEARNS,
    );
  },
  /** Up in the air at once, for whoever has the code that gives everything, and for a plane that is his. */
  given: (face: number, lift: number, kind = 0): void =>
    gets(
      { ...NEW, kind },
      kind >= HELI && lift < STOREY ? parked(face, KINDS[kind].craft) : aloft(face, lift, KINDS[kind].craft),
    ),
  hint: (): string | null => {
    if (jet.now) return stands(jet.run) && performance.now() > tells ? `Leave the ${says()}` : null;
    const p = meant();
    return p && `Take the ${KINDS[p.kind].says}`;
  },
  /** The key for taking and leaving. Says whether it was somebody else's, and null when there is nothing here for it. */
  use: (free: (x: number, y: number) => boolean): "took" | "own" | null => {
    if (jet.now) {
      if (!jet.run.down) return null;
      if (stands(jet.run)) jets.leaves(free);
      else note({ symbol: "", says: "Stop first" }, SHOW);
      return "own";
    }
    const p = meant();
    if (!p) return null;
    if (p.id >= 0) jet.gone.add(p.id);
    jet.left = jet.left.filter((o) => o !== p);
    Object.assign(me, { x: p.x, y: p.y, lift: p.perch ?? 0, look: p.way });
    gets({ ...p, ...(p.mine ? {} : { id: (last -= 1), stand: p.id }), mine: true }, parked(p.way, KINDS[p.kind].craft));
    tells = performance.now() + LEARNS;
    note(
      {
        symbol: "",
        says:
          p.kind >= HELI
            ? "It goes straight up and stands in the air. Come down gently"
            : p.kind === FIGHTER
              ? "A short run is enough. Look up to climb"
              : "Back out first, then a long run. Look up to climb",
      },
      LEARNS,
    );
    return p.mine ? "own" : "took";
  },
  /** It stays where it is, and he stands beside the door. */
  leaves: (free: (x: number, y: number) => boolean, wreck = false): void => {
    const p = jet.now;
    if (!p) return;
    const { x, y } = me,
      { face } = jet.run,
      perch = p.kind >= HELI && me.lift > STOREY ? me.lift : undefined;
    jet.left = [...jet.left, { ...p, x, y, way: face, wreck, perch }].slice(-KEEPS);
    const at = perch !== undefined && wreck ? undefined : exits(p.kind, x, y, face).find((q) => free(q.x, q.y));
    if (at) Object.assign(me, at);
    lets();
  },
  /** He is out of it in the air, and it flies on without him. */
  flees: (
    as: Pick<Alone, "x" | "y" | "z" | "v" | "face" | "pitch" | "bank">,
    { kind, coat, marks, harm = 0 }: Pick<Parked, "kind" | "coat" | "marks" | "harm"> = NEW,
    tops: Empty["tops"] = () => null,
  ): void => {
    const back = Math.cos(as.pitch) < 0,
      from = { ...as, face: back ? as.face + Math.PI : as.face, pitch: Math.asin(Math.sin(as.pitch)) };
    jet.empty = [
      ...jet.empty,
      { ...alone(from), id: (last -= 1), kind, coat, marks, smokes: harm >= SMOKY, tops },
    ].slice(-EMPTIES);
    if (jet.now) lets();
  },
  /** Somebody else is out of his, and it goes down by itself, smoking. */
  falls: (
    as: Pick<Alone, "x" | "y" | "z" | "v" | "face" | "pitch" | "bank">,
    kind: number,
    tops: Empty["tops"],
  ): void => {
    jet.empty = [
      ...jet.empty,
      { ...alone(as), id: (last -= 1), kind, coat: 0, smokes: true, others: true, tops },
    ].slice(-EMPTIES);
  },
  /** It has come down where nobody is: pieces and smoke in the field, or nothing but smoke over the water. */
  ends: (e: Empty, t: number): void => {
    const { kind, coat, x, y, z, face: way } = e;
    jet.empty = jet.empty.filter((o) => o !== e);
    jets.bursts(
      { x, y, z: z + 1, floor: z, t, face: way, v: e.v, into: e.goal[3] === "water" ? "water" : "ground" },
      { kind, coat },
      !e.others,
    );
    if (e.goal[3] === "water") jet.fumes = [...jet.fumes, { x, y, z, t }].slice(-KEEPS);
  },
  /** It blows up with him in it, or without him. Nothing stays but pieces, and its stand gets another one later. */
  bursts: (
    at: Pick<Blast, "x" | "y" | "z" | "floor" | "t" | "face" | "v"> & { into: Into },
    { kind, coat, stand }: Pick<Parked, "kind" | "coat" | "stand"> = jet.now ?? NEW,
    /** It goes on his bill. */ his = true,
  ): void => {
    jet.blasts = [...jet.blasts, { ...at, kind, coat, stand, size: sizeOf(KINDS[kind].long) }];
    alarm.raise({ kind: "blast", x: at.x, y: at.y, by: "player", t: at.t });
    if (his) happen("burst", at.into, at.v);
  },
  /** He is gone from it all at once, somewhere else or on something else. What still flies is back on its stand. */
  drops: (free: (x: number, y: number) => boolean): void => {
    if (!jet.now) return;
    if (jet.run.down) {
      const { x, y } = me;
      jets.leaves(free);
      Object.assign(me, { x, y });
    } else {
      if (jet.now.stand !== undefined) jet.gone.delete(jet.now.stand);
      lets();
    }
  },
  /** Nothing is left of it, for it lies in the river. */
  sinks: lets,
  says,
};
if (world.get().fly === "jet") world.set({ fly: "arms" });
