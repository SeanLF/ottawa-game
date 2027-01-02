import { uni, wrap } from "../../base/core/runtime-globals.ts";
import { inHand, trail } from "../../place/street/street-life/hand-holding.ts";
import { alarm } from "../../play/rides/bystander-fright.ts";
import type { Rush } from "../../play/rides/dodge-rules.ts";
import type { CrowdState } from "./crowd-state.ts";
import { type Fear, frighten, posture } from "./fright.ts";
import { gait } from "./gait.ts";
import { type Air, type Member, SLOWED } from "./habits.ts";
import type { Company } from "./instanced-people.ts";
import type { peopleArriving } from "./people-arriving.ts";
import type { Order, Part, Person } from "./person.ts";
import { letDown } from "./putdown.ts";
import { waiters } from "./queue-waiters.ts";
import { HELD_AT, isHeld } from "./unhoused.ts";
import { passing } from "./veer.ts";
import { GRID, spot, type Way } from "./ways.ts";

interface Needs {
  air: () => Air;
  chance: () => number;
  clear: (w: Way) => boolean | undefined;
  draw: Company;
  enter: ReturnType<typeof peopleArriving>["enter"];
  high: ReturnType<typeof import("./walkability.ts").grades>;
  near: Map<string, Set<number>>;
  parts: WeakMap<Person, Part>;
  people: Person[];
  walking: {
    act: (kind: number, name: string, pace?: number) => number[];
    shift: (p: Person, next: readonly number[]) => void;
    stroll: (p: Person, rain: number) => void;
  };
  ways: Way[];
}

export const ordersToPeople = (state: CrowdState, needs: Needs) => {
  const { air, chance, clear, draw, enter, high, near, parts, people, walking, ways } = needs;
  const { all } = draw;
  const { act, shift, stroll } = walking;
  const putDown = (): void => {
    for (const p of people) {
      const part = parts.get(p),
        down = part ? letDown(part.does) : null;
      if (part && down) {
        part.does = down;
        part.shown = down.act;
        part.plays = "";
      }
    }
  };
  const scared = (p: Person, part: Part, rush: Rush | null, flees: boolean, dt: number): boolean => {
    const { acts } = all[p.kind],
      t = uni.uT.value,
      boss = part.lead && parts.get(part.lead),
      seen = rush && alarm({ x: p.x, y: p.y, own: p.own, child: part.kid }, rush),
      fear = seen?.act && acts[seen.act] ? seen.act : undefined;
    if (seen) part.seen = { ...seen };
    else if (part.seen && (part.seen.left -= dt) < 0) part.seen = undefined;
    part.nerves = frighten(
      part.nerves,
      boss ? (boss.nerves.scare?.act === "startle" && fear === "startle" ? fear : undefined) : fear,
      part.shown,
      flees,
      t,
      (name: Fear) => acts[name][1] / acts[name][2],
    );
    const { scare } = part.nerves,
      still = !!boss && boss.nerves.scare !== null && !boss.plays.endsWith("walk"),
      plays = still && !scare ? "stand" : posture(scare, part.shown, flees || (!!boss && !still));
    if (plays !== part.plays) {
      part.plays = plays;
      if (scare && plays === scare.act) {
        const [first, count, fps] = acts[plays];
        shift(p, [first, count, fps, (((-scare.since * fps) % count) + count) % count]);
      } else if (!acts[plays][3]) shift(p, act(p.kind, plays));
    }
    if (scare?.act === "fist" && part.seen) {
      const turn = Math.atan2(part.seen.y - p.y, part.seen.x - p.x) - p.face;
      p.face += Math.max(-4 * dt, Math.min(4 * dt, wrap(turn)));
    }
    return scare !== null && plays === scare.act;
  };
  const joins = (one: Person, hurt: Person): void => {
    const a = parts.get(one),
      b = parts.get(hurt);
    if (!a || !b || !all[one.kind].acts.helps || !all[hurt.kind].acts.leans) {
      limps(hurt);
      return;
    }
    for (const o of people) {
      const q = parts.get(o);
      if (q?.lead === one || q?.lead === hurt) q.lead = undefined;
    }
    a.does = { ...a.does, act: "helps", carry: "", dog: false };
    b.does = { ...b.does, act: "leans", carry: "", side: HELD_AT, back: 0, dog: false };
    a.lead = undefined;
    b.lead = one;
    a.mate = hurt;
    b.mate = one;
    a.habit = b.habit = "helped away";
    for (const [p, q] of [
      [one, a],
      [hurt, b],
    ] as const) {
      p.pace = 0.55 * p.size;
      q.shown = q.does.act;
      q.plays = "";
      q.told = undefined;
    }
    join(one);
  };
  const limps = (p: Person): void => {
    stroll(p, air().rain);
    p.pace = 0.6 * p.size;
    join(p);
  };
  const child = (p: Person): boolean => p.kind >= draw.grown && p.kind < draw.born;
  const join = (p: Person): boolean => {
    let best = 1e9;
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1])
        for (const k of near.get(`${Math.floor(p.x / GRID) + i},${Math.floor(p.y / GRID) + j}`) ?? []) {
          const w = ways[k];
          if (w.kind === 2 || !clear(w)) continue;
          for (let s = 0; s <= w.long; s += 4) {
            const [x, y] = spot(w, s),
              far = Math.hypot(x - p.x, y - p.y);
            if (far < best && Math.abs((high.at(k, s) ?? p.z) - p.z) < 3) {
              best = far;
              p.way = k;
              p.s = p.forth ? s : w.long - s;
            }
          }
        }
    return best < 1e9;
  };
  const alight = (id: string, at: Pick<Person, "x" | "y" | "z" | "face">, habit = "rider"): Person | null => {
    const kind = all.findIndex((k) => k.id === id);
    if (kind < 0) return null;
    const p = enter(
      { as: "adult", side: 0, back: 0, act: "walk", carry: "", size: 1, brolly: false, dog: false },
      habit,
      1.3,
      air().rain,
      kind,
      { ...at, way: 0, forth: true, s: 0, side: 0 },
    );
    if (join(p)) return p;
    people.pop();
    return null;
  };
  const leavesQueue = (p: Person): Part | undefined => {
    const does: Member = {
      as: "adult",
      side: 0,
      back: 0,
      act: "walk",
      carry: "",
      size: p.size,
      brolly: false,
      dog: false,
    };
    p.pace = 1.3 * p.size;
    if (!join(p)) {
      p.pace = 0;
      return undefined;
    }
    waiters.delete(p);
    parts.set(p, {
      habit: "rider",
      does,
      shown: "walk",
      rolled: 0,
      look: 0,
      kid: false,
      nerves: { scare: null, calm: {} },
      plays: "",
      gait: gait(),
      lag: 0,
      here: state.frame,
    });
    return parts.get(p);
  };
  const back = (p: Person): void => {
    p.forth = !p.forth;
    p.s = ways[p.way].long - p.s;
    p.side = -p.side;
    for (const o of people) {
      const q = parts.get(o);
      if (q?.lead === p && q.does.act !== "led" && !isHeld(q.does.act)) q.does = { ...q.does, side: -q.does.side };
    }
  };
  const obey = (p: Person, part: Part, order: Order, rain: number): void => {
    const old = part.told,
      { act: name, since, pace = 0, from } = order,
      t = uni.uT.value,
      acts = all[p.kind].acts,
      plays =
        (name === "jog" && part.shown === "pram") || (SLOWED[part.shown] && (acts[name]?.[3] ?? 0) > 0)
          ? part.shown
          : name;
    const ill = order.ill !== undefined && old?.ill === undefined;
    if (ill || (!old && !child(p))) {
      part.lead = undefined;
      for (const o of people) {
        const q = parts.get(o);
        if (q?.lead === p && (ill || (!child(o) && !isHeld(q.does.act)))) q.lead = undefined;
      }
    }
    if ((ill && part.shown === "pram") || ((ill || order.lies) && (part.shown === "rolls" || part.shown === "carts"))) {
      part.stood = { at: { ...p, act: [...p.act] }, what: part.shown };
      if (part.shown !== "pram") part.does = { ...part.does, act: "walk" };
      part.shown = "";
    }
    if (pace && !p.pace) stroll(p, rain);
    if ((old?.to || (old?.ill !== undefined && order.ill === undefined)) && !order.to && pace) join(p);
    if (from && !order.to && !passing(part.track, t)) {
      const w = ways[p.way],
        [, , dx, dy] = spot(w, p.forth ? p.s : w.long - p.s);
      if (
        ((from.x - p.x) * dx + (from.y - p.y) * dy) * (p.forth ? 1 : -1) >
        0.3 * Math.hypot(from.x - p.x, from.y - p.y)
      )
        back(p);
    }
    if (order.mount) {
      part.told = order;
      return;
    }
    if (order.row !== undefined) {
      p.act = [order.row, 1, 0, 0, 0, 1, 0, 0];
      part.plays = "";
      part.told = order;
      return;
    }
    const [first, count, fps, speed] = acts[plays] ?? acts.stand,
      beats = speed ? (fps * pace) / p.size / speed : fps,
      strides = speed > 0 && since === undefined;
    if (part.plays !== plays || old?.since !== since) {
      if (!strides)
        shift(p, [
          first,
          count,
          beats,
          since === undefined ? chance() * count : (((-since * beats) % count) + count) % count,
        ]);
    } else if (!strides && Math.abs(p.act[2] - beats) > 1e-6) {
      const f = t * p.act[2] + p.act[3] - t * beats;
      p.act[2] = beats;
      p.act[3] = ((f % count) + count) % count;
    }
    part.plays = plays;
    part.told = order;
  };
  const clasps = (p: Person, part: Part, order: Order | null): void => {
    const lead = part.lead,
      pulls = order !== null && inHand(order);
    if (lead && part.does.act === "led") {
      const back = trail(parts.get(lead)?.gait.v ?? 0, lead.pace);
      if (Math.abs(back - part.does.back) > 0.01) part.does = { ...part.does, back };
      if (pulls) part.plays = "led";
    } else if (
      pulls &&
      part.shown === "lead" &&
      people.some((o) => {
        const q = parts.get(o);
        return q?.lead === p && q.does.act === "led";
      })
    )
      part.plays = "lead";
  };
  const loose = (part: Part, from: { x: number; y: number }): void => {
    if (!part.dog) return;
    state.strays.add(Object.assign(part.dog, { from: { x: from.x, y: from.y } }));
    part.dog = undefined;
    part.does = { ...part.does, dog: false };
  };
  return {
    alight,
    back,
    child,
    clasps,
    joins,
    leavesQueue,
    limps,
    loose,
    obey,
    putDown,
    scared,
  };
};
