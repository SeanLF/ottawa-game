import type { Box, Standing } from "../../base/core/body-collision.ts";
import { happen } from "../../base/core/game-events.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { sounds } from "../../base/sound/synth.ts";
import type { Fly } from "../../play/flying/flight-physics.ts";
import { alarm } from "../traffic/alarm.ts";
import { type Alone, alone } from "./abandoned-aircraft.ts";
import { type Blast, type Flames, type Into, type Soot, sizeOf } from "./crash-explosions.ts";
import { aloft, parked, type Run, stands } from "./flying-physics.ts";
import type { Spot } from "./ground-service.ts";
import { FIGHTER, HELI, KINDS, offPlane, REACH } from "./helicopter-kinds.ts";
import { atBridge, atPlane, dented, exits, PARTS, type Part, type Solid } from "./taxi-collision.ts";

export interface Parked {
  id: number;
  kind: number;
  coat: number;
  x: number;
  y: number;
  z: number;
  way: number;
  mine?: boolean;
  wreck?: boolean;
  burns?: number;
  rolls?: boolean;
  stand?: number;
  harm?: number;
  perch?: number;
  marks?: number;
}
export interface Empty extends Alone {
  id: number;
  kind: number;
  coat: number;
  marks?: number;
  smokes?: boolean;
  others?: boolean;
  tops: (x: number, y: number) => number | null;
}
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
export interface Fumes {
  x: number;
  y: number;
  z: number;
  t: number;
}
export const FIELD = [2060, -10924] as const;
export const SMOKY = 0.5;
const KEEPS = 4,
  EMPTIES = 10,
  SHOW = 2600,
  LEARNS = 6000,
  NEW: Parked = { id: -1, kind: 0, coat: 0.3, x: 0, y: 0, z: 0, way: 0, mine: true };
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
  soots: Soot[];
  flames: Flames[];
  guests: Guest[];
  works: number;
  ramp: readonly Standing<Box>[];
  tops: readonly (readonly number[])[];
  spots: readonly Spot[];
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
  ramp: [],
  tops: [],
  spots: [],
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
const meant = (): Parked | null => {
  let best: Parked | null = null,
    least = Infinity;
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
  solid: (): Standing<Box>[] => {
    const near = (b: { x: number; y: number }): boolean => Math.abs(b.x - me.x) < NEAR && Math.abs(b.y - me.y) < NEAR;
    return [
      ...[...jet.near, ...jet.left].filter(near).flatMap((p) => {
        const c = Math.cos(p.way),
          s = Math.sin(p.way);
        return KINDS[p.kind].low.map(([a, b, half, wide], k) => ({
          x: p.x + c * a - s * b,
          y: p.y + s * a + c * b,
          z: p.z,
          tall: jet.tops[p.kind]?.[k] ?? Infinity,
          dx: c,
          dy: s,
          front: half,
          rear: -half,
          wide,
        }));
      }),
      ...jet.ramp.filter(near),
    ];
  },
  blocks: (walls: Solid): Solid => {
    const own = jet.now,
      others = [...jet.near, ...jet.left]
        .filter((p) => p !== own && p.id !== own?.stand && Math.hypot(p.x - me.x, p.y - me.y) < BESIDE)
        .map(atPlane);
    return (x, y, high, round) =>
      walls(x, y, high, round) || atBridge(x, y, high, round) || others.some((is) => is(x, y, high, round));
  },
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
  bursts: (
    at: Pick<Blast, "x" | "y" | "z" | "floor" | "t" | "face" | "v"> & { into: Into },
    { kind, coat, stand }: Pick<Parked, "kind" | "coat" | "stand"> = jet.now ?? NEW,
    his = true,
  ): void => {
    jet.blasts = [...jet.blasts, { ...at, kind, coat, stand, size: sizeOf(KINDS[kind].long) }];
    alarm.raise({ kind: "blast", x: at.x, y: at.y, by: "player", t: at.t });
    if (his) happen("burst", at.into, at.v);
  },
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
  sinks: lets,
  says,
};
if (world.get().fly === "jet") world.set({ fly: "arms" });
