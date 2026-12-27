import { past } from "../core/past";
import type * as THREE from "three";
import type { Block, Older } from "../city/block";
import { CELL, HALF, me, name } from "../core/core";
import { ROW } from "../green/common";
import { SHRUBS } from "../green/shrubs";
import { type Grove, sow } from "../green/trees";
import { type Lot as House, standing } from "../houses/lot";
import type { Spot } from "../houses/outline";
import type { Row } from "../houses/shape";
import type { Post } from "../core/room";
import type { Sign } from "../buildings/signs";
import { farmsIn, keeps, wild } from "./country";
import { inTown, townly } from "./limits";
import look from "./look.json";
import { clear, type Ground, knownIn, laidOut, type Lot, settled, taken } from "./lots";
import { deckAt } from "../bridge/decks";
import { altered, bend, bends, earlier, groundOf, sampled } from "./relief";
import { basin } from "./basin";
import { basined, holds, yardAt } from "./dock.ts";
import { beds } from "./ground";
import { netOf } from "./net";
import { tracks } from "./rails";
import { afar } from "./afar";
import { bygone } from "./bygone";
import { heaps, raised, type Yard } from "./heaps";
import { onRailway } from "./railway";
import { smoke } from "./smoke";
import { type Held, shade, yardsOf } from "./yards";
import { houseOf, on, type Plot, shopOf, type Stack, wallsOf } from "./stock";

/** `modern` says for each house of the block whether it makes room in the 1890s. */
type Known = Block & { readonly modern: readonly boolean[] };
type Height = (x: number, y: number) => number | null;
/** A house of the 1890s: where it stands, its height over its base, its base over the sea and its chimneys. */
export interface Home extends Plot {
  top: number;
  base: number;
  stacks: Stack[];
  row: Row;
}
/** A block as it was: the same ground, but other houses, other names and other heights. All that asks a block for its houses can ask this one. */
export type Aged = Older & {
  homes: readonly Home[] /** What stands in its yards and fields, made after the houses, and how to make it. */;
  yard: Yard | null;
  lay: () => Yard;
};
const REACH = 45,
  YARDS = 330,
  STEEP = 2.4,
  LOOK = 40,
  SHORE = [99, 99],
  LAWN = 255,
  LEANS = 6.28,
  plants = [look.plants.country, look.plants.town].map(
    (names) => new Set(names.map((n) => SHRUBS.findIndex((s) => s === n))),
  );
const middle = ([a, b]: readonly [Spot, Spot]): Spot => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const lasting = new WeakMap<Known, (x: number, y: number, but: number) => boolean>();
/** The houses of a block that stood in the 1890s already: does one of them stand at a place? */
const standingIn = (b: Known): ((x: number, y: number, but: number) => boolean) => {
  const had = lasting.get(b) ?? standing(b.whole.filter((_, k) => !b.modern[b.whole[(k >> 3) * 8 + 7]]));
  lasting.set(b, had);
  return had;
};

/** The rows of a list that stay. */
const those = (rows: Float32Array, stays: (at: number) => boolean): number[] => {
  const out: number[] = [];
  for (let k = 0; k < rows.length / ROW; k += 1) if (stays(k * ROW)) out.push(k);
  return out;
};
const only = (rows: Float32Array, list: readonly number[], more = 0): Float32Array => {
  const out = new Float32Array((list.length + more) * ROW);
  list.forEach((k, n) => {
    out.set(rows.subarray(k * ROW, (k + 1) * ROW), n * ROW);
  });
  return out;
};
/** The trees and shrubs of a block: those of today that stood there, and the bush. One that leans over the water has grown there long. */
const wooded = (
  g: Grove,
  trees: readonly { x: number; y: number; z: number; high: number; wide: number; kind: number }[],
  felled: (x: number, y: number) => boolean,
): Grove => {
  const stay = those(
      g.rows,
      (o) => (g.rows[o + 5] >= LEANS && !holds(g.rows[o], g.rows[o + 1])) || !felled(g.rows[o], g.rows[o + 1]),
    ),
    more = sow(
      Float32Array.from(trees.flatMap((t) => [t.x, t.y, t.z, t.high, t.wide, 0])),
      -99,
      g.x - HALF,
      g.y - HALF,
      g.z,
      () => SHORE,
      Float32Array.from(trees, (t) => t.kind + 1),
      () => LAWN,
    ),
    rows = only(g.rows, stay, more.count);
  rows.set(more.rows, stay.length * ROW);
  const plot = g.plot && {
    ...g.plot,
    rows: only(
      g.plot.rows,
      those(g.plot.rows, (o) => {
        const [x, y] = g.plot!.rows.subarray(o, o + 2);
        return plants[Number(inTown(x, y))].has(Math.floor(g.plot!.rows[o + 6]) % 16) && !felled(x, y);
      }),
    ),
  };
  const wild = g.bank && those(g.bank.rows, (o) => !felled(g.bank!.rows[o], g.bank!.rows[o + 1])),
    bank = g.bank && wild && { ...g.bank, rows: only(g.bank.rows, wild), count: wild.length };
  return {
    ...g,
    bank,
    rows,
    type: Uint8Array.from([...stay.map((k) => g.type[k]), ...more.type]),
    count: stay.length + more.count,
    plot: plot && { ...plot, count: plot.rows.length / ROW },
  };
};

/** `around` is this block and its neighbours, as far as they are there. */
export const aged = (block: Known, stands: Height, lots: readonly Lot[], around: readonly Known[]): Aged => {
  const ground0 = groundOf(around.map((b) => (b.unlaid ? { ...b, ground: b.unlaid } : b))),
    flat = altered(block.i, block.j) ? earlier(ground0) : null,
    height: Height = flat
      ? (x, y) => {
          const z = flat(x, y),
            own = ground0(x, y);
          return z !== null && own !== null && Math.abs(z - own) > 0.05 ? z : stands(x, y);
        }
      : stands;
  const { whole: W, feet: F, own, modern, i, j } = block,
    x0 = i * CELL,
    y0 = j * CELL,
    homes: Home[] = [],
    signs: Sign[] = [],
    olds = around.map(standingIn),
    at = (x: number, y: number): Known | undefined =>
      around.find((b) => b.i === Math.floor(x / CELL) && b.j === Math.floor(y / CELL));
  const owner = (x: number, y: number): number => {
    let best = -1,
      least = 1.5;
    for (let k = 0; k < W.length; k += 8) {
      const ex = W[k + 2] - W[k],
        ey = W[k + 3] - W[k + 1],
        t = Math.max(0, Math.min(1, ((x - W[k]) * ex + (y - W[k + 1]) * ey) / (ex * ex + ey * ey || 1))),
        d = Math.hypot(W[k] + ex * t - x, W[k + 1] + ey * t - y);
      if (d < least) {
        least = d;
        best = W[k + 7];
      }
    }
    return best;
  };
  for (const s of block.signs) {
    const [ax, ay, bx, by, base, top] = s,
      x = (ax + bx) / 2,
      y = (ay + by) / 2;
    if (modern[owner(x, y)] === false) {
      const { name: called, sort } = shopOf(x * 1.7 + y);
      signs.push([ax, ay, bx, by, base, top, called, sort]);
    }
  }
  const ground: Ground = {
    kept: (x, y) => olds.some((there) => there(x, y, -1)),
    wet: (x, y) => (at(x, y)?.wet?.(x, y) ?? null) !== null,
    trunks: around.flatMap((b) =>
      b.posts.filter(
        (p) =>
          !p.dream &&
          !p.live &&
          p.x > x0 - REACH &&
          p.x < x0 + CELL + REACH &&
          p.y > y0 - REACH &&
          p.y < y0 + CELL + REACH,
      ),
    ),
  };
  const real = knownIn(i, j, ground.kept),
    country = townly(i, j) < 1,
    farms = country ? farmsIn(i, j).filter((p) => clear(p, { ...ground, trunks: [] })) : [],
    held: Held[] = lots.map((lot) => {
      const stands = settled(lot, ground);
      return { lot, stands: stands.some(taken) ? [] : stands };
    });
  for (const plot of [...real, ...held.flatMap((h) => h.stands), ...farms]) {
    const spots = wallsOf(plot).map(([a]) => height(...a)),
      base = Math.min(...spots.map((z) => z ?? Infinity));
    if (!Number.isFinite(base) || (Math.max(...spots.map((z) => z ?? base)) - base > STEEP && !real.includes(plot)))
      continue;
    const { row, top, stacks } = houseOf(plot);
    homes.push({ ...plot, top, base, stacks, row });
    if (plot.use === "shop") {
      const { name: called, sort } = shopOf(plot.seed);
      signs.push([...plot.a, ...plot.b, base, top, called, sort]);
    }
  }
  const all = [...own],
    walls: number[] = [],
    feet: number[] = [],
    news: (House & { row: Row; stacks: Stack[] })[] = [];
  for (let k = 0; k < W.length; k += 8)
    if (!modern[W[k + 7]]) {
      walls.push(...W.subarray(k, k + 8));
      feet.push(F[k / 4], F[k / 4 + 1]);
    }
  homes.forEach((h, n) => {
    const id = -(((i + 512) * 1024 + j + 512) * 512 + n + 1);
    for (const [a, b] of wallsOf(h)) {
      walls.push(...a, ...b, 0, h.top, h.base, all.length);
      feet.push(Math.max(0, (height(...middle([a, b])) ?? h.base) - h.base), 0);
    }
    news.push({
      own: id,
      kind: 1,
      top: h.top,
      area: h.deep * Math.hypot(h.b[0] - h.a[0], h.b[1] - h.a[1]),
      at: middle([h.a, h.b]),
      row: { ...h.row, own: id },
      stacks: h.stacks,
    });
    all.push(id);
  });
  const tops = new Uint8Array(CELL * CELL);
  for (const { whole, modern: gone } of around) {
    // a house belongs to one block, but it may reach into the next
    const cuts = new Map<number, number[]>();
    for (let k = 0; k < whole.length; k += 8) {
      const [ax, ay, bx, by] = [whole[k], whole[k + 1] - y0, whole[k + 2], whole[k + 3] - y0],
        whose = whole[k + 7];
      if (whole[k + 4] || gone[whose]) continue;
      for (
        let v = Math.max(0, Math.floor(Math.min(ay, by) - 0.5));
        v < Math.min(CELL, Math.max(ay, by) + 0.5);
        v += 1
      ) {
        if (ay > v + 0.5 === by > v + 0.5) continue;
        const line = cuts.get(whose * CELL + v) ?? [];
        line.push(ax + ((v + 0.5 - ay) / (by - ay)) * (bx - ax) - x0);
        cuts.set(whose * CELL + v, line);
      }
    }
    for (const [at, line] of cuts) {
      const v = at % CELL;
      line.sort((a, b) => a - b);
      for (let k = 1; k < line.length; k += 2)
        for (let u = Math.max(0, Math.floor(line[k - 1])); u <= Math.min(CELL - 1, Math.ceil(line[k])); u += 1)
          tops[v * CELL + u] = block.tops[v * CELL + u];
    }
  }
  const reaching = around
    .flatMap((b) => (b === block ? [] : knownIn(b.i, b.j, ground.kept)))
    .map((p) => ({ ...p, top: houseOf(p).top })); // a long shed of the next block
  const inside = [...homes, ...reaching];
  for (const h of inside) {
    const spots = wallsOf(h).map(([a]) => a),
      [u0, u1, v0, v1] = [
        Math.min(...spots.map((p) => p[0])) - x0,
        Math.max(...spots.map((p) => p[0])) - x0,
        Math.min(...spots.map((p) => p[1])) - y0,
        Math.max(...spots.map((p) => p[1])) - y0,
      ];
    for (let v = Math.max(0, Math.floor(v0)); v <= Math.min(CELL - 1, v1); v += 1)
      for (let u = Math.max(0, Math.floor(u0)); u <= Math.min(CELL - 1, u1); u += 1)
        if (on(h, x0 + u + 0.5, y0 + v + 0.5)) tops[v * CELL + u] = Math.round(h.top);
  }
  const moved = (x: number, y: number): boolean =>
      flat !== null && Math.abs((flat(x, y) ?? 0) - (ground0(x, y) ?? 0)) > 0.3,
    felled = (x: number, y: number): boolean =>
      !keeps(x, y) ||
      holds(x, y) ||
      (basined(i, j) && yardAt(x, y) > -1) ||
      moved(x, y) ||
      inside.some((h) => on(h, x, y, -1)),
    trees = [...(country ? wild(i, j) : []), ...held.flatMap(shade)].flatMap((t) => {
      const z = height(t.x, t.y);
      return z === null ||
        ground.kept(t.x, t.y) ||
        ground.wet(t.x, t.y) ||
        onRailway(t.x, t.y) ||
        inside.some((h) => on(h, t.x, t.y, -3))
        ? []
        : [{ ...t, z }];
    });
  const posts = trees.map(({ x, y, high }) => ({ x, y, r: 0.12 + high * 0.013, dream: false }));
  const lay = (): Yard =>
      raised(
        yardsOf(
          held,
          farms,
          country,
          i,
          j,
          (x, y) =>
            !ground.kept(x, y) && !ground.wet(x, y) && !onRailway(x, y) && !inside.some((h) => on(h, x, y, 0.1)),
        ),
        height,
      ),
    fenced = (x: number, y: number, room: number): Post[] => mine.yard?.fenced(x, y, room) ?? [];
  const mine = {
    ...(block.unlaid && { ground: block.unlaid, levels: null }),
    ...(flat && { ground: sampled(block.unlaid ? { ...block, ground: block.unlaid } : block, flat), levels: null }),
    edges: Float32Array.from(walls),
    posts,
    felled,
    grove: wooded(block.grove, trees, felled),
    own: all,
    whole: Float32Array.from(walls),
    feet: Float32Array.from(feet),
    lots: [...block.lots.filter((l) => !modern[own.indexOf(l.own)]), ...news],
    signs,
    sign: null,
    tops,
    homes,
    yard: null as Yard | null,
    lay,
    fenced,
  };
  return Object.create(
    block,
    Object.fromEntries(Object.entries(mine).map(([key, value]) => [key, { value, writable: true, enumerable: true }])),
  ) as Aged;
};

/** The blocks of the old city, made one a call while he is there, the nearest first. A block still shows its houses of today until its older ones are ready. */
export const town = (
  scene: THREE.Scene,
  blocks: ReadonlyMap<string, Known>,
  height: Height,
  ways: readonly (readonly number[])[],
) => {
  const up = new Map<string, Aged>(),
    of = new Map<string, Known>(),
    all = new Map<string, Block>(),
    alone = new Set<string>(),
    fumes = smoke(scene, up),
    stuff = heaps(scene, up),
    net = netOf(ways),
    lots = laidOut(net),
    streets = beds(net),
    dock = basin(scene),
    rails = tracks(scene, net);
  bygone.afar ??= afar(net);
  let best: Known | null = null,
    least = Infinity,
    calls = 0;
  const drop = (key: string): void => {
    const had = up.get(key);
    if (had?.sign) {
      const sign: THREE.Mesh = had.sign;
      sign.removeFromParent();
      sign.userData.done();
      had.sign = null;
    }
    const b = of.get(key);
    if (b) {
      b.older = null;
      streets.lift(b);
      dock.lift(b);
      rails.lift(b);
      if (altered(b.i, b.j) || b.unlaid) bend(b, null);
    }
    up.delete(key);
    of.delete(key);
    alone.delete(key);
  };
  const left = (b: Known, key: string): void => {
      if (blocks.get(key) !== b || !past(b.i * CELL + HALF, b.j * CELL + HALF)) {
        drop(key);
        if (blocks.get(key) === b) all.set(key, b);
      }
    },
    over = (_: Block, key: string): void => {
      if (!blocks.has(key)) all.delete(key);
    };
  const round = ({ i, j }: Known): Known[] => {
    const out: Known[] = [];
    for (let v = j - 1; v <= j + 1; v += 1)
      for (let u = i - 1; u <= i + 1; u += 1) {
        const b = blocks.get(name(u, v));
        if (b) out.push(b);
      }
    return out;
  };
  const waiting = (b: Known, key: string): void => {
    if (up.has(key)) return;
    if (all.get(key) !== b) all.set(key, b);
    if (!past(b.i * CELL + HALF, b.j * CELL + HALF)) return;
    const far = Math.hypot(b.i * CELL + HALF - me.x, b.j * CELL + HALF - me.y);
    if (far < least) {
      least = far;
      best = b;
    }
  };
  /** A block made before its neighbours were there may have put a house into an old building of theirs. It is made again then. */
  const joined = (key: string): void => {
    const b = of.get(key),
      olds = b ? round(b) : [];
    if (!b || olds.length < 9) return;
    alone.delete(key);
    const x0 = b.i * CELL,
      y0 = b.j * CELL,
      reaches = (o: Known): boolean =>
        o !== b &&
        o.whole.some(
          (x, k) =>
            k % 8 === 0 &&
            !o.modern[o.whole[k + 7]] &&
            x > x0 &&
            x < x0 + CELL &&
            o.whole[k + 1] > y0 &&
            o.whole[k + 1] < y0 + CELL,
        );
    if (
      altered(b.i, b.j) ||
      olds.some(reaches) ||
      up.get(key)?.homes.some((h) => wallsOf(h).some(([[x, y]]) => olds.some((o) => standingIn(o)(x, y, -1))))
    )
      best = b;
  };
  /** Yards come last: one block a call, the nearest first, and only while no houses are missing. */
  const furnish = (): void => {
    let far = YARDS,
      bare: Aged | undefined;
    for (const b of up.values()) {
      const d = Math.hypot(b.i * CELL + HALF - me.x, b.j * CELL + HALF - me.y);
      if (!b.yard && d < far) {
        far = d;
        bare = b;
      }
    }
    if (!bare) return;
    bare.yard = bare.lay();
    bare.posts.push(...bare.yard.posts);
  };
  return {
    /** The blocks that have their older houses. */ up: up as ReadonlyMap<string, Aged>,
    /** All blocks, each as old as it is by now. */ all: all as ReadonlyMap<string, Block>,
    step: (): void => {
      fumes.step(performance.now());
      best = null;
      least = Infinity;
      of.forEach(left);
      all.forEach(over);
      blocks.forEach(waiting);
      if (!best && (calls += 1) % LOOK === 0) alone.forEach(joined);
      stuff.step(performance.now());
      const next = best as Known | null;
      if (!next) {
        furnish();
        return;
      }
      const key = name(next.i, next.j),
        around = round(next);
      drop(key);
      const old = aged(next, height, lots(next.i, next.j), around);
      if (bends(next)) bend(next, old.ground, (x, y) => deckAt(x, y) === null);
      if (around.length < 9) alone.add(key);
      next.older = old;
      streets.lay(next);
      dock.lay(next, around);
      rails.lay(
        next,
        groundOf([old, ...around.map((b) => b.older ?? b)] as Block[]),
        (x, y) => around.find((b) => b.i === Math.floor(x / CELL) && b.j === Math.floor(y / CELL))?.wet?.(x, y) ?? null,
      );
      of.set(key, next);
      up.set(key, old);
      all.set(key, old);
    },
    leave: (): void => {
      if (!all.size) return;
      for (const key of [...up.keys()]) drop(key);
      all.clear();
      fumes.clear();
      stuff.clear();
    },
  };
};
export type Town = ReturnType<typeof town>;
