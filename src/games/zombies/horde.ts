import { me } from "../../core";
import type { Folk, Person } from "../../folk";
import type { Stage } from "..";
import type { Wave } from "../register";
import type { Front } from "../shelter";
import { type Field, field, kept } from "./field.ts";
import type { Spot } from "./hunt.ts";
import { type Eye, lair, sees } from "./lair.ts";
import { begins, countOf, due, flows, owes, sent, type Tide, waveAt, whichOf } from "./tide.ts";

const STALE = 2.5, MOVED = 1, SOON = 0.25, LATELY = 3, FIRST = 4, AGAIN = 0.4, BLOCK = 30, CALLED = 5, STUCK = 2.5, OUT = 6;
/** A plain grown body; nobody in a uniform. */
const PLAIN = /^(Fem|M)ale_Adult_\d+$/i;
interface Rules { rest: number; near: number; far: number; lost: number }
interface Site { stage: Pick<Stage, "free" | "shops" | "ground">; crowd: Folk; rules: Rules; waves: readonly Wave[]; /** Grown people who can still turn. */ well: () => Person[]; /** One more of them is there, of this sort. */ enters: (p: Person, sort: string) => void }
/** Brings them on: which wave it is, who comes next, from where, and the way each of them takes to him. */
export const horde = ({ stage, crowd, rules, waves, well, enters }: Site) => {
  const lately: number[] = [], ground = kept(stage.free), ids = new Set<string>(), used: string[] = [];
  let map: Field | null = null, drawn = -9, now: Tide | null = null, tried = -9, called = 0, ever = 0;
  const redraw = (t: number, you: Spot): Field => {
    if (!map || t - drawn > STALE || t < drawn || (Math.hypot(map.x - you.x, map.y - you.y) > MOVED && t - drawn > SOON)) { ground.next(); map = field(ground.free, you.x, you.y); drawn = t; }
    return map;
  };
  const eyeOf = (you: Spot): Eye => ({ x: you.x, y: you.y, look: me.look });
  const doors = (you: Spot): Set<Front> => new Set([[0, 0], [BLOCK, 0], [-BLOCK, 0], [0, BLOCK], [0, -BLOCK]].flatMap(([i, j]) => [...stage.shops(you.x + i, you.y + j)]));
  /** Somebody who was not here before, or, where nobody could come from unseen, a passer-by he does not look at. */
  const comes = (you: Spot, sort: string, close: boolean): boolean => {
    const eye = eyeOf(you), here = redraw(drawn, you), all = well();
    for (const p of all) if (PLAIN.test(crowd.nameOf(p))) ids.add(crowd.nameOf(p));
    const names = [...ids].filter((id) => !used.slice(used.length - Math.min(used.length, Math.floor(ids.size / 2))).includes(id)), id = names[Math.floor(Math.random() * names.length)], fronts = doors(you), from = lately.slice(-LATELY);
    const at = id === undefined ? null : (close ? lair(here, eye, fronts, [rules.near, rules.near + FIRST], from, Math.random) : null) ?? lair(here, eye, fronts, [rules.near, rules.far], from, Math.random), z = at && stage.ground(at.x, at.y);
    const one = at && z !== null && id !== undefined ? crowd.alight(id, { x: at.x, y: at.y, z, face: Math.atan2(you.y - at.y, you.x - at.x) }, "undead") : null, p = one ?? all.filter((o) => { const far = Math.hypot(o.x - you.x, o.y - you.y); return far > rules.near && far < rules.lost && !sees(here, eye, o.x, o.y); })[0];
    if (!p) return false;
    if (one) used.push(id);
    lately.push(Math.atan2(p.y - you.y, p.x - you.x));
    enters(p, sort);
    return true;
  };
  return {
    /** `left`: how many of them are about or about to turn. */
    step: (t: number, you: Spot | null, left: number): void => {
      if (!you) return;
      redraw(t, you);
      now ??= begins(t);
      now = flows(now, waves, { t, left, rest: rules.rest });
      if (t - tried < AGAIN) return;
      const more = called > 0 && now.phase === "comes" && left < waveAt(waves, now.wave).together + CALLED;
      if (!more && !due(now, waves, { t, left, rest: rules.rest })) return;
      tried = t;
      if (!comes(you, more ? "shuffler" : whichOf(waveAt(waves, now.wave), now.sent), !now.sent)) return;
      ever += 1;
      if (more) called -= 1;
      else now = sent(now, t);
    },
    /** The way to him from there, round the houses, or `null` where the map does not know it. */
    way: (x: number, y: number): number | null => map?.way(x, y) ?? null,
    /** Whether one of them can be taken away unseen, because it is far off or cannot get through. */
    lost: ({ x, y }: Spot, stuck: number, you: Spot): boolean => { const far = Math.hypot(x - you.x, y - you.y); return !!map && far > OUT && (far > rules.lost || stuck > STUCK) && !sees(map, eyeOf(you), x, y); },
    back: (): void => { if (now) now = owes(now); },
    calls: (many: number): void => { called += many; },
    state: () => { if (!now) return null; const wave = waveAt(waves, now.wave); return { ...now, says: wave.says, count: countOf(wave), left: Math.max(0, countOf(wave) - now.sent), ever, last: now.wave === waves.length - 1, beyond: now.wave >= waves.length }; },
  };
};
export type Horde = ReturnType<typeof horde>;
