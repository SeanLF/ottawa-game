import { atOnce } from "./bites.ts";
import { away, counters, serves, stall } from "./court.ts";
import { blocks, nearest, stock } from "./department.ts";
import { on, type Plan, type Point, type Room, type Segment, type Story } from "./plan.ts";

export interface Piece {
  id: string;
  file: string;
  size: [w: number, h: number, d: number];
  against: "wall" | "middle" | "front";
  for: string[];
}
export interface Put {
  id: string;
  x: number;
  y: number;
  z: number;
  turn: number;
  r: number;
  w: number;
  d: number;
  size?: number;
  month?: number /** It hangs on the wall, over what stands there: nobody walks into it and it throws no shadow on the floor. */;
  hangs?: boolean;
}

const lots = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const into = (r: Room, [ax, ay, bx, by]: Segment): Point => {
  const l = Math.hypot(bx - ax, by - ay) || 1,
    n: Point = [-(by - ay) / l, (bx - ax) / l],
    mx = (ax + bx) / 2,
    my = (ay + by) / 2;
  const depth = (side: number) =>
    [0.3, 0.8, 1.5, 2.5].filter((d) => on(r.floor, mx + n[0] * d * side, my + n[1] * d * side)).length;
  return depth(1) >= depth(-1) ? n : [-n[0], -n[1]];
};
const SERVED = { counter_hot: 1, counter_till: 1 },
  AISLE = 1.15,
  DOOR = 1.9,
  LOW = 1.3,
  BARE = 1.5,
  LOOSE = 1.2,
  ROOMY = 250,
  KITCHEN = 6,
  WIDEST = 3.6,
  /** Nothing stands on a walkway that runs so close along the eating hall. */ LANE = 2.6,
  LIKE: Record<string, string> = { ticket: "service", information: "service", music: "home", "": "beauty" };

/** What stands in a shop. `gates`: the doors to the street that open into it. Pauses often, because a department store takes long. */
export const fillOf = function* (
  r: Room,
  z: number,
  pieces: Piece[],
  seed: number,
  gates: readonly Point[] = [],
): Generator<"more", Put[]> {
  const serving = serves(r) && pieces.some((p) => p.id === "counter_hot"),
    chance = lots(seed * 7919 + 13),
    group = r.group === "other" || r.group === "shop" ? (LIKE[r.kind] ?? "home") : r.group,
    fits = serving
      ? pieces.filter((p) =>
          [
            "cookline",
            "fridge",
            ...(stall(r) ? [] : r.goods ? ["long_table", "fern"] : ["dine", "dine_two", "dine_free"]),
          ].includes(p.id),
        )
      : r.goods
        ? pieces.filter((p) => r.goods?.includes(p.id))
        : pieces.filter(
            (p) =>
              (p.for.includes(group) || (r.group === "tech" && p.id === "shelf_goods")) &&
              (p.id !== "shelf_books" || /book|stationery|library|music/.test(r.kind)),
          ),
    out: Put[] = [];
  if (r.shut || !r.door || !fits.length) return out;
  const window =
    serving || fits.some((p) => p.against === "front")
      ? null
      : fits.filter((p) => p.against === "middle" && p.size[1] < LOW && p.id !== "till");
  const pick = (how: Piece["against"]) => {
    if (how === "front" && window) return window.length ? window[Math.floor(chance() * window.length)] : null;
    const l = fits.filter((p) => p.against === how);
    return l.length ? l[Math.floor(chance() * l.length)] : null;
  };
  const gate = r.door,
    open = (x: number, y: number, half: number) =>
      near(gate, x, y) > (r.area < 20 ? 0.9 : DOOR) + half * 0.6 &&
      gates.every((g) => Math.hypot(g[0] - x, g[1] - y) > 3 + half),
    parts = serving ? [] : blocks(r);
  const apart = (x: number, y: number, r2: number, gap: number) =>
    out.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r2 + gap);
  const put = (p: Piece, x: number, y: number, turn: number) =>
    out.push({
      id: p.id,
      x,
      y,
      z,
      turn,
      r: Math.min(0.75, Math.max(p.size[0], p.size[2]) / 2),
      w: p.size[0],
      d: p.size[2],
    });
  const inside = (x: number, y: number) => on(r.floor, x, y);
  if (serving) out.push(...counters(r, z, (w) => into(r, w)));
  const bar = out.filter((o) => o.id in SERVED),
    ahead = (x: number, y: number) =>
      bar.every(
        (o) =>
          (x - o.x) * Math.cos(o.turn) + (y - o.y) * Math.sin(o.turn) > 1.7 ||
          (r.area > ROOMY && Math.hypot(x - o.x, y - o.y) > KITCHEN),
      );
  for (const id of r.once ?? []) {
    const p = pieces.find((q) => q.id === id),
      seat = pieces.find((q) => q.id === "bench"),
      mid: Point = [(gate[0] + gate[2]) / 2, (gate[1] + gate[3]) / 2],
      half = p ? Math.max(p.size[0], p.size[2]) / 2 : 0,
      box = r.floor.flatMap((q) => q.outer);
    let best: { x: number; y: number; score: number } | null = null;
    if (p)
      for (let x = Math.min(...box.map((q) => q[0])); x < Math.max(...box.map((q) => q[0])); x += 1.3) {
        yield "more";
        for (let y = Math.min(...box.map((q) => q[1])); y < Math.max(...box.map((q) => q[1])); y += 1.3) {
          if (!inside(x, y)) continue;
          const room = Math.min(...[...r.solid, ...r.glass].map((w) => near(w, x, y))),
            far = Math.hypot(x - mid[0], y - mid[1]),
            score = -Math.abs(far - 17) - Math.abs(room - half - 1.2) * 2;
          if (room > half + 0.6 && (!best || score > best.score)) best = { x, y, score };
        }
      }
    if (!p || !best) continue;
    const turn = Math.atan2(mid[1] - best.y, mid[0] - best.x),
      c = Math.cos(turn),
      q = Math.sin(turn);
    out.push({ id, x: best.x, y: best.y, z, turn, r: half * 0.9, w: p.size[0], d: p.size[2] });
    if (seat)
      for (let row = 0; row < 5; row += 1)
        for (const a of [-3.3, -1.1, 1.1, 3.3]) {
          const b = 3.4 + row * 1.35,
            x = best.x - q * a + c * b,
            y = best.y + c * a + q * b;
          if (inside(x, y) && open(x, y, 0.9) && [...r.solid, ...r.glass].every((w) => near(w, x, y) > 1.6))
            out.push({ id: "bench", x, y, z, turn: turn + Math.PI, r: 0.75, w: seat.size[0], d: seat.size[2] });
        }
  }
  for (const w of r.solid) {
    yield "more";
    const l = Math.hypot(w[2] - w[0], w[3] - w[1]),
      n = into(r, w),
      ux = (w[2] - w[0]) / l,
      uy = (w[3] - w[1]) / l;
    const next = (s: number, k: number): Piece | null => {
      if (!parts.length) return pick("wall");
      const { own } = nearest(parts, w[0] + ux * s + n[0] * 3, w[1] + uy * s + n[1] * 3),
        list = own.wall.map((_, q) => pieces.find((o) => o.id === own.wall[(k + q) % own.wall.length]));
      return list.find((o) => o && s + o.size[0] < l - 0.1) ?? null;
    };
    let p = next(0.2, 0),
      from = 0.2,
      k = 0;
    if (!p || l < p.size[0] + 0.3) continue;
    for (; p && from + p.size[0] < l - 0.1; from += p.size[0] + 0.08) {
      const s: number = from + p.size[0] / 2,
        x = w[0] + ux * s + n[0] * (p.size[2] / 2 + 0.05),
        y = w[1] + uy * s + n[1] * (p.size[2] / 2 + 0.05),
        half = p.size[0] / 2 - 0.05,
        clear = [-half, half].every((q) => inside(x + ux * q + n[0] * 0.3, y + uy * q + n[1] * 0.3));
      if (
        clear &&
        open(x, y, half) &&
        out.every(
          (o) =>
            Math.hypot(o.x - x, o.y - y) > (o.w + p!.size[0]) / 2 - 0.02 ||
            (Math.abs(Math.sin(o.turn - Math.atan2(n[1], n[0]))) < 0.2 &&
              Math.hypot(o.x - x, o.y - y) > (o.w + p!.size[0]) / 2 - 0.05),
        )
      )
        put(p, x, y, Math.atan2(n[1], n[0]));
      if (parts.length) {
        const had: Piece = p;
        k += 1;
        p = next(from + had.size[0] + 0.08, k);
        if (!p) break;
        from += had.size[0] - p.size[0];
      } else if (chance() < 0.12) {
        p = pick("wall") ?? p;
        from += 0.4;
      }
    }
  }
  for (const w of r.glass) {
    yield "more";
    const l = Math.hypot(w[2] - w[0], w[3] - w[1]),
      n = into(r, w),
      ux = (w[2] - w[0]) / l,
      uy = (w[3] - w[1]) / l;
    for (let s = 0.9; s < l - 0.6; s += 1.5 + chance() * 1.6) {
      const p = pick("front");
      if (!p) break;
      const x = w[0] + ux * s + n[0] * (p.size[2] / 2 + 0.35),
        y = w[1] + uy * s + n[1] * (p.size[2] / 2 + 0.35),
        half = p.size[0] / 2;
      if (
        inside(x + ux * half, y + uy * half) &&
        inside(x - ux * half, y - uy * half) &&
        open(x, y, half) &&
        apart(x, y, half, 0.15)
      )
        put(
          p,
          x,
          y,
          r.group === "food" ? Math.atan2(n[1], n[0]) + Math.PI : Math.atan2(-n[1], -n[0]) + (chance() - 0.5) * 0.7,
        );
    }
  }
  const mid: Point = [(gate[0] + gate[2]) / 2, (gate[1] + gate[3]) / 2],
    n = into(r, gate),
    ux = -n[1],
    uy = n[0],
    till = fits.find((p) => p.id === "till");
  let paid = !till;
  if (parts.length) {
    const first = out.find((o) => r.once?.includes(o.id));
    out.push(...(yield* stock(r, z, pieces, out, gates, first ? [first.x, first.y] : null)));
    paid ||= out.some((o) => o.id === "till");
  } else
    for (let a = 3.2; a < 60; a += 2.7) {
      yield "more";
      for (let row = -10; row <= 10; row += 1) {
        const b = row * 2.9,
          x = mid[0] + n[0] * a + ux * b,
          y = mid[1] + n[1] * a + uy * b;
        if (!inside(x, y) || !ahead(x, y) || [...r.solid, ...r.glass].some((w) => near(w, x, y) < AISLE + 0.75))
          continue;
        const p = !paid && a > 5 && Math.abs(b) < 6 ? till : pick("middle");
        if (!p || (p.id === "till" && paid) || chance() < 0.12) continue;
        const half = Math.max(p.size[0], p.size[2]) / 2;
        if (!open(x, y, half) || !apart(x, y, half, AISLE - 0.35)) continue;
        if (p.id === "till") paid = true;
        put(p, x, y, Math.atan2(-n[1], -n[0]) + (Math.floor(chance() * 2) * Math.PI) / 2);
      }
    }
  const squeeze = function* (p: Piece): Generator<"more", boolean> {
      const half = Math.max(p.size[0], p.size[2]) / 2;
      for (let a = 2.4; a < 40; a += 0.5) {
        if (a % 4 < 0.5) yield "more";
        for (const b of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.6, -3.6, 5, -5]) {
          const x = mid[0] + n[0] * a + ux * b,
            y = mid[1] + n[1] * a + uy * b;
          if (
            !inside(x, y) ||
            !ahead(x, y) ||
            [...r.solid, ...r.glass].some((w) => near(w, x, y) < half + 0.25) ||
            !open(x, y, half) ||
            !apart(x, y, Math.min(0.75, half), 0.55)
          )
            continue;
          put(p, x, y, Math.atan2(-n[1], -n[0]));
          return true;
        }
      }
      return false;
    },
    any = function* (list: Piece[]): Generator<"more", boolean> {
      for (const p of list) if (yield* squeeze(p)) return true;
      return false;
    };
  if (till && !paid) yield* squeeze(till);
  const middle = fits
    .filter((p) => p.against === "middle" && p.id !== "till")
    .sort((a, b) => Math.max(a.size[0], a.size[2]) - Math.max(b.size[0], b.size[2]));
  if (!out.some((o) => middle.some((p) => p.id === o.id)))
    for (let k = 0; k < 3; k += 1) if (!(yield* any(middle.slice(k % 2)))) break;
  const box = r.floor.flatMap((q) => q.outer),
    loose = middle.filter((p) => Math.max(p.size[0], p.size[2]) < 2),
    some = loose.length ? loose : middle,
    cook = pieces.filter((p) => p.id === "prep"),
    xs = box.map((q) => q[0]),
    ys = box.map((q) => q[1]);
  const cells = new Map<number, Put[]>(),
    cellOf = (x: number, y: number): number => Math.floor(x / WIDEST) * 4096 + Math.floor(y / WIDEST),
    mark = (o: Put): void => {
      for (const i of [-1, 0, 1])
        for (const j of [-1, 0, 1]) {
          const q = cellOf(o.x + i * WIDEST, o.y + j * WIDEST),
            had = cells.get(q);
          if (had) had.push(o);
          else cells.set(q, [o]);
        }
    };
  out.forEach(mark);
  if (r.area > 60 && (some.length || cook.length))
    for (let x = Math.min(...xs) + 0.6; x < Math.max(...xs); x += LOOSE) {
      yield "more";
      for (let y = Math.min(...ys) + 0.6; y < Math.max(...ys); y += LOOSE) {
        const behind = !ahead(x, y);
        if (
          !(behind ? cook : some).length ||
          !inside(x, y) ||
          cells.get(cellOf(x, y))?.some((o) => Math.hypot(o.x - x, o.y - y) < Math.max(o.r, o.w / 2) + BARE)
        )
          continue;
        const p = behind ? cook[0] : some[Math.floor(chance() * some.length)],
          half = Math.max(p.size[0], p.size[2]) / 2,
          wall = [...r.solid, ...r.glass].reduce<{ w: Segment | null; far: number }>(
            (a, w) => {
              const far = near(w, x, y);
              return far < a.far ? { w, far } : a;
            },
            { w: null, far: 99 },
          );
        if (wall.far < half + (behind ? 0.95 : AISLE + 0.5) || !open(x, y, half)) continue;
        const [ex, ey] = wall.w ? into(r, wall.w) : n;
        put(p, x, y, Math.atan2(ey, ex));
        mark(out[out.length - 1]);
      }
    }
  return out;
};
export const fill = (...of: Parameters<typeof fillOf>): Put[] => atOnce(fillOf(...of));

export const hallOf = function* (s: Story, pieces: Piece[], plan: Plan): Generator<"more", Put[]> {
  const out: Put[] = [],
    fits = pieces.filter((p) => p.for.includes("corridor") && p.against === "middle"),
    edges = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => r.front)],
    chance = lots(s.level * 311 + 97);
  if (!fits.length) return out;
  for (const w of s.ways)
    for (let k = 6; k < w.length; k += 2) {
      const ax = w[k - 2],
        ay = w[k - 1],
        l = Math.hypot(w[k] - ax, w[k + 1] - ay),
        ux = (w[k] - ax) / l,
        uy = (w[k + 1] - ay) / l;
      for (let d = 3; d < l - 2; d += 5.5 + chance() * 3) {
        yield "more";
        const side = (chance() < 0.5 ? -1 : 1) * (0.2 + chance() * 0.5),
          x = ax + ux * d - uy * side,
          y = ay + uy * d + ux * side,
          room = Math.min(...edges.map((e) => near(e, x, y)));
        if (
          room < 3.3 ||
          away(s, x, y) < LANE ||
          !on(s.plates, x, y) ||
          plan.ramps.some((r) => near([...r.low, ...r.high], x, y) < 4) ||
          out.some((o) => Math.hypot(o.x - x, o.y - y) < 5)
        )
          continue;
        const rare = out.length % 4 === 0,
          some = fits.filter((p) => (p.id === "planter" || p.id === "bench") !== rare),
          p = (some.length ? some : fits)[Math.floor(chance() * (some.length || fits.length))];
        out.push({
          id: p.id,
          x,
          y,
          z: s.floor,
          turn: Math.atan2(uy, ux) + Math.PI / 2,
          r: Math.min(0.75, Math.max(p.size[0], p.size[2]) / 2),
          w: p.size[0],
          d: p.size[2],
        });
      }
    }
  return out;
};
export const hall = (...of: Parameters<typeof hallOf>): Put[] => atOnce(hallOf(...of));
