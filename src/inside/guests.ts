import { type Seat, SITS } from "../seats/places.ts";
import { atOnce } from "./bites.ts";
import { away } from "./court.ts";
import type { Put } from "./furnish.ts";
import { on, type Plan, type Point, type Room, type Segment, type Story } from "./plan.ts";

export interface Guest {
  x: number;
  y: number;
  z: number;
  face: number;
  act: "stand" | "talk" | "hear" | "phone" | "sit";
  r: number;
  who?: "child";
  month?: number;
  always?: boolean /** Which of the people it is. */;
  body?: string /** The same number is always the same person, whoever else is there. */;
  seed?: number /** He is there to eat, so he comes at the hours of the meals. */;
  eats?: boolean;
}
export interface Rider {
  ramp: number;
  side: -1 | 1;
  at: number;
  act: string;
  turn: number;
  off: number;
  look: number;
}
const lots = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const EVERY = 8,
  ROUND = [0.4, 0.4 + Math.PI / 2 + 0.12, 0.4 + Math.PI - 0.1, 0.4 + Math.PI * 1.5 + 0.06],
  CHAIR = 0.6,
  BODY = 0.27,
  LINE = 0.72,
  LOOK = 0.85,
  WORK = new Set(["workbench", "sewing", "bed"]);
/** Which of the people stands at the desk of a guarded door. */
const KEEPER = "Male_Adult_08";
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const SEATS: Record<
  string,
  {
    spots: [a: number, b: number, turn?: number, /** Higher than a chair. */ up?: number][];
    often: number /** On how many of them, from the first, somebody may sit: before the others there is no food. */;
    fed?: number;
  }
> = {
  salon: { spots: [[0, 0.3, Math.PI]], often: 0.65 },
  dine: {
    spots: [
      [-0.3, 0.66, Math.PI],
      [0.3, 0.66, Math.PI],
      [-0.3, -0.66],
      [0.3, -0.66],
    ],
    often: 0.8,
  },
  dine_two: {
    spots: [
      [-0.3, 0.66, Math.PI],
      [0.3, -0.66],
      [0.3, 0.66, Math.PI],
      [-0.3, -0.66],
    ],
    often: 0.8,
    fed: 2,
  },
  dine_free: {
    spots: [
      [0.3, 0.66, Math.PI],
      [-0.3, 0.66, Math.PI],
      [-0.3, -0.66],
      [0.3, -0.66],
    ],
    often: 0.35,
    fed: 1,
  },
  duo: {
    spots: [
      [0, 0.62, Math.PI],
      [0, -0.62],
    ],
    often: 0.6,
  },
  quad_garden: {
    spots: [
      [-0.3, 0.66, Math.PI],
      [0.3, 0.66, Math.PI],
      [-0.3, -0.66],
      [0.3, -0.66],
    ],
    often: 0.6,
  },
  booth: {
    spots: [
      [-0.33, 0.68, Math.PI],
      [0.33, 0.68, Math.PI],
      [-0.33, -0.68],
      [0.33, -0.68],
    ],
    often: 0.7,
  },
  perch: {
    spots: [-0.93, -0.31, 0.31, 0.93].flatMap((a): [number, number, number, number][] => [
      [a, 0.78, Math.PI, 0.3],
      [a, -0.78, 0, 0.3],
    ]),
    often: 0.45,
  },
  long_table: {
    spots: [-1.15, -0.4, 0.35, 1.1].flatMap((a): [number, number, number][] => [
      [a, 0.76, Math.PI],
      [a, -0.76, 0],
    ]),
    often: 0.55,
  },
  sewing: { spots: [[-0.42, 0.62, Math.PI]], often: 0.7 },
  steps: {
    spots: [
      [-0.9, 0.38],
      [-0.2, 0.38],
      [0.7, 0.38],
    ],
    often: 0.4,
  },
  tree_big: {
    spots: [0.3, 1.4, 2.7, 4.1, 5.3].map((a): [number, number, number] => [
      Math.sin(a) * 1.6,
      Math.cos(a) * 1.6,
      a * -1,
    ]),
    often: 0.4,
  },
  bench: {
    spots: [
      [-0.6, 0],
      [0, 0],
      [0.6, 0],
    ],
    often: 0.5,
  },
  sofa: {
    spots: [
      [-0.4, 0.05],
      [0.4, 0.05],
    ],
    often: 0.55,
  },
  armchair: { spots: [[0, 0.05]], often: 0.55 },
};
for (const id of ["duo", "booth", "perch"]) SEATS[`${id}_garden`] = SEATS[id];
/** Everywhere in the halls where a piece of furniture has a seat, whoever sits there. */
export const seatsOf = (puts: readonly Put[]): Seat[] =>
  puts.flatMap((p) => {
    const at = (a: number, b: number, face: number | null, up = 0): Seat => {
        const x = p.x - Math.sin(p.turn) * a + Math.cos(p.turn) * b,
          y = p.y + Math.cos(p.turn) * a + Math.sin(p.turn) * b;
        return { x, y, z: p.z + SITS + up, face: face ?? Math.atan2(p.y - y, p.x - x) };
      },
      size = p.size ?? 1;
    return p.id === "food_table"
      ? ROUND.map((a) => at(Math.sin(a) * CHAIR, Math.cos(a) * CHAIR, null))
      : (SEATS[p.id]?.spots ?? []).map(([a, b, turn = 0, up]) => at(a * size, b * size, p.turn + turn, up));
  });
const busy = (r: Room) => (r.group === "food" ? 0.8 : r.group === "market" ? 0.6 : 0.35);

/** Everybody in the halls who is not walking: on seats, at the till, in line, at the shelves, before the windows. Pauses after each room. */
export function* placing(s: Story, puts: readonly Put[], plan: Plan, seed = s.level + 1): Generator<"more", Guest[]> {
  const chance = lots(seed * 5381 + 29),
    out: Guest[] = [],
    here = puts.filter((p) => Math.abs(p.z - s.floor) < 1.5),
    hard = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => (r.shut ? r.front : [...r.solid, ...r.glass]))];
  const free = (x: number, y: number, gap = BODY + 0.12, but?: Put) =>
    hard.every((w) => near(w, x, y) > gap) &&
    here.every((p) => p === but || Math.hypot(p.x - x, p.y - y) > p.r + gap - 0.05) &&
    out.every((g) => Math.hypot(g.x - x, g.y - y) > 0.55) &&
    !plan.ramps.some((r) => near([...r.low, ...r.high], x, y) < plan.half + 0.9);
  const add = (x: number, y: number, face: number, act: Guest["act"], up = 0) => {
    out.push({ x, y, z: s.floor + up, face, act, r: BODY });
  };
  const from = (p: Put, a: number, b: number): Point => [
    p.x - Math.sin(p.turn) * a + Math.cos(p.turn) * b,
    p.y + Math.cos(p.turn) * a + Math.sin(p.turn) * b,
  ];
  for (const [k, p] of here.entries()) {
    if (k % EVERY === EVERY - 1) yield "more";
    const seat = SEATS[p.id];
    const eats = Boolean(seat && s.court && away(s, p.x, p.y) === 0);
    if (seat)
      for (const [a, b, turn = 0, up] of seat.spots.slice(0, seat.fed))
        if (chance() < seat.often) {
          const [x, y] = from(p, a * (p.size ?? 1), b * (p.size ?? 1));
          add(x, y, p.turn + turn, "sit", up);
          if (eats) out[out.length - 1].eats = true;
          if (p.id === "salon") add(...from(p, 0.42, 0.86), p.turn + Math.PI + 0.45, "talk");
        }
    if (p.id === "reception") {
      add(...from(p, 0.2, -0.75), p.turn, "stand");
      Object.assign(out[out.length - 1], { always: true, body: KEEPER });
    }
    if (WORK.has(p.id) && chance() < 0.55) {
      const [x, y] = from(p, (chance() - 0.5) * 0.8, -0.78);
      if (free(x, y, 0.2, p)) add(x, y, p.turn, chance() < 0.7 ? "phone" : "hear");
    }
    if (p.id === "counter_hot" || p.id === "counter_till") {
      const till = p.id === "counter_till",
        hall = (x: number, y: number) =>
          on(s.plates, x, y) &&
          hard.every((w) => near(w, x, y) > BODY + 0.05 || s.rooms.some((r) => r.glass.includes(w))) &&
          out.every((g) => Math.hypot(g.x - x, g.y - y) > 0.55),
        [cx, cy] = from(p, till ? 0.3 : (chance() - 0.5) * 0.9, -0.76);
      add(cx, cy, p.turn, till ? "talk" : "phone");
      out[out.length - 1].always = true;
      const most = s.rooms.length === 1 ? s.rooms[0].line : undefined,
        many = Math.min(most ?? Infinity, till ? 1 + Math.floor(chance() * 5) : chance() < 0.5 ? 1 : 0);
      for (let k = 0; k < many; k += 1) {
        const [x, y] = from(p, till ? 0.2 + 0.14 * Math.sin(k * 2.1) : (chance() - 0.5) * 1.4, 0.98 + k * LINE);
        if (!hall(x, y)) break;
        add(
          x,
          y,
          p.turn + Math.PI + (chance() - 0.5) * 0.4,
          chance() < 0.3 ? "phone" : k === 0 && till ? "hear" : "stand",
        );
      }
      yield "more";
    }
    if (WORK.has(p.id)) yield "more";
    if (p.id === "food_table" && chance() < 0.7)
      for (const a of ROUND)
        if (chance() < 0.6) {
          const [x, y] = from(p, Math.sin(a) * CHAIR, Math.cos(a) * CHAIR);
          add(x, y, Math.atan2(p.y - y, p.x - x), "sit");
        }
  }
  for (const r of s.rooms) {
    if (r.shut || !r.door || r.fitted) continue;
    yield "more";
    const own = here.filter((p) => on(r.floor, p.x, p.y)),
      inside = ([x, y]: Point, but?: Put) => on(r.floor, x, y) && free(x, y, undefined, but);
    for (const till of own.filter((p) => p.id === "till")) {
      const back = from(till, 0.1, -0.75);
      if (r.puts || inside(back, till)) add(...back, till.turn, "stand");
      if (r.puts) out[out.length - 1].always = true;
      const many = Math.min(r.line ?? Infinity, Math.floor(chance() * (busy(r) * 9)));
      for (let k = 0; k < many; k += 1) {
        const [x, y] = from(till, 0.12 * Math.sin(k * 2.1), 0.85 + k * LINE);
        if (!inside([x, y], till)) break;
        add(x, y, till.turn + Math.PI + (chance() - 0.5) * 0.3, chance() < 0.35 ? "phone" : "stand");
      }
    }
    for (const [k, p] of own.entries()) {
      if (k % EVERY === EVERY - 1) yield "more";
      if (
        p.hangs ||
        p.id === "till" ||
        p.id === "column" ||
        p.id === "gable" ||
        p.id === "podium" ||
        p.id.startsWith("counter_") ||
        SEATS[p.id] ||
        WORK.has(p.id) ||
        p.id === "food_table" ||
        chance() > 0.12 + busy(r) * 0.25
      )
        continue;
      const [x, y] = from(p, (chance() - 0.5) * p.w * 0.5, p.d / 2 + 0.5 + BODY);
      if (inside([x, y], p)) add(x, y, p.turn + Math.PI, "stand");
    }
    for (const w of r.glass) {
      const long = Math.hypot(w[2] - w[0], w[3] - w[1]),
        ux = (w[2] - w[0]) / (long || 1),
        uy = (w[3] - w[1]) / (long || 1),
        side = on(r.floor, w[0] + (ux * long) / 2 - uy * 0.4, w[1] + (uy * long) / 2 + ux * 0.4) ? -1 : 1;
      yield "more";
      for (let d = 1 + chance() * 3; d < long - 0.8; d += 4 + chance() * 9) {
        const x = w[0] + ux * d - uy * LOOK * side,
          y = w[1] + uy * d + ux * LOOK * side,
          face = Math.atan2(-ux * side, uy * side);
        if (!on(s.plates, x, y) || !free(x, y, 0.5)) continue;
        const act = chance();
        add(x, y, face + (chance() - 0.5) * 0.5, act < 0.6 ? "stand" : "phone");
        const mx = x + ux * 0.7,
          my = y + uy * 0.7;
        if (act < 0.35 && on(s.plates, mx, my) && free(mx, my, 0.5)) {
          out[out.length - 1].act = "hear";
          out[out.length - 1].face = face - 0.7 * side;
          add(mx, my, face + 0.7 * side, "talk");
        }
      }
    }
    yield "more";
  }
  return out;
}
export const guests = (...of: Parameters<typeof placing>): Guest[] => atOnce(placing(...of));
/** People on the escalators: alone or in pairs, by the rail, turned to each other, looking down or around. */
export const riders = (plan: Plan): Rider[] => {
  const chance = lots(4711),
    out: Rider[] = [];
  plan.ramps.forEach((r, ramp) => {
    if (r.still) return;
    const long = Math.hypot(r.high[0] - r.low[0], r.high[1] - r.low[1]);
    for (const side of [-1, 1] as const)
      for (let at = chance() * 0.2; at < 1; at += (0.9 + chance() * 3.4) / long) {
        const how = chance(),
          off = (chance() < 0.8 ? 1 : -1) * (0.08 + chance() * 0.09);
        if (how < 0.3 && at + 0.8 / long < 1) {
          out.push({ ramp, side, at, act: "hear", turn: 0.2 * Math.sign(off), off, look: 0 });
          at += 0.8 / long;
          out.push({ ramp, side, at, act: "talk", turn: 2.5 * Math.sign(off), off: -off * 0.6, look: 0 });
        } else if (how < 0.5) out.push({ ramp, side, at, act: "phone", turn: (chance() - 0.5) * 0.5, off, look: 0 });
        else if (how < 0.75)
          out.push({
            ramp,
            side,
            at,
            act: "leash-stand",
            turn: 0.15 * Math.sign(off),
            off: Math.sign(off) * 0.19,
            look: (chance() - 0.5) * 1.4,
          });
        else out.push({ ramp, side, at, act: "stand", turn: (chance() - 0.5) * 1.5, off, look: (chance() - 0.5) * 2 });
      }
  });
  return out;
};
