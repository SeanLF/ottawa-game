import { uni } from "../../base/core/runtime-globals.ts";
import { gait as treads } from "../../play/rides/gaits.ts";
import { beatAt, movingOf, shifted, stillOf } from "./animation-frames.ts";
import type { CrowdState } from "./crowd-state.ts";
import { doing } from "./habits.ts";
import type { Kind } from "./instanced-people.ts";
import type { Part, Person } from "./person.ts";

const CADENCE = 2.7,
  RUNS = 1.7,
  STARTS = 0.2;
export const ENDS = 0.12;

interface Needs {
  all: Kind[];
  chance: () => number;
  parts: WeakMap<Person, Part>;
}

export const walkingAnimations = (_state: CrowdState, needs: Needs) => {
  const { all, chance, parts } = needs;
  const missing = new Set<string>();
  const untaught = (name: string, acts: Record<string, number[]>): number[] => {
    if (!missing.has(name)) {
      missing.add(name);
      console.warn("nobody taught this model to", name);
    }
    return acts.stand;
  };
  const act = (kind: number, name: string, pace = 0): number[] => {
    const [first, count, fps, speed] = all[kind].acts[name] ?? untaught(name, all[kind].acts);
    return [first, count, speed ? (fps * pace) / speed : fps * (0.9 + chance() * 0.2), chance() * count];
  };
  const beat = (a: readonly number[]): number => beatAt(a, uni.uT.value);
  const shift = (p: Person, next: readonly number[]): void => {
    p.act = shifted(p.act, next, uni.uT.value);
  };
  const rides = (p: Person, part: Part, v: number): void => {
    const h = (part.hoofs ??= { now: "stand", was: "stand", turns: 0 }),
      { acts } = all[p.kind],
      goes = Math.max(v, Math.min(1.2, Math.abs(h.turns) * 0.9)),
      now = (p.act[7] ?? 0) > 0 ? h.now : treads(h.now, goes),
      row = acts[`horse-${now}`],
      old = acts[`horse-${h.now}`],
      fps = row[3] ? Math.min(CADENCE * row[1], (row[2] * goes) / p.size / row[3]) : row[2],
      t = uni.uT.value;
    if (part.plays !== "horse") {
      part.plays = "horse";
      h.now = h.was = "stand";
      h.turns = 0;
      const [first, count, rate] = acts["horse-stand"];
      p.act = [first, count, rate, chance() * count, 0, 1, 0, 0];
      return;
    }
    if (now !== h.now) {
      const f = (beat(p.act) / old[1]) * row[1] - t * fps;
      h.was = h.now;
      h.now = now;
      shift(p, [row[0], row[1], fps, ((f % row[1]) + row[1]) % row[1]]);
    } else if (Math.abs(p.act[2] - fps) > 0.01 * Math.abs(fps)) {
      const f = beat(p.act) - t * fps;
      p.act[2] = fps;
      p.act[3] = ((f % row[1]) + row[1]) % row[1];
    }
  };
  const legs = (p: Person, part: Part, v: number): void => {
    const { acts } = all[p.kind],
      name = acts[part.plays] ? part.plays : part.shown,
      row = acts[name];
    if (!row?.[3]) return;
    if (v < (p.act[0] === row[0] && p.act[2] ? ENDS : STARTS)) {
      const rest = name === "pram" ? null : acts[stillOf(name)];
      if (!rest) {
        if (p.act[2]) {
          p.act[3] = beat(p.act);
          p.act[2] = 0;
        }
      } else if (p.act[0] !== rest[0]) shift(p, [rest[0], rest[1], rest[2], p.own % rest[1]]);
      return;
    }
    const slow = name === "jog" && v < RUNS ? acts.walk : row,
      fps = (slow[2] * v) / p.size / slow[3];
    if (p.act[0] !== slow[0]) shift(p, [slow[0], slow[1], fps, chance() * slow[1]]);
    else if (Math.abs(p.act[2] - fps) > 0.01 * Math.abs(fps)) {
      const f = beat(p.act) - uni.uT.value * fps;
      p.act[2] = fps;
      p.act[3] = ((f % slow[1]) + slow[1]) % slow[1];
    }
  };
  const stroll = (p: Person, rain: number): void => {
    const part = parts.get(p);
    p.pace = 1.15 * p.size;
    if (part) {
      part.does = {
        ...part.does,
        act: movingOf(part.does.act),
      };
      part.shown = part.plays = doing(part.does, part.does.carry, rain).act;
    }
    shift(p, act(p.kind, part?.shown ?? "walk", 1.15));
  };
  return { act, shift, rides, legs, stroll };
};
