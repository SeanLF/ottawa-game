import { builtIn, changesFor, fireIn, folded } from "./building-history.ts";
import streets from "./data/chain.json" with { type: "json" };
import type { Gable, Style, Variant } from "./house-styles.ts";
import { FABRICS, FAMILIES, useStyles } from "./house-styles.ts";
import type { Fabric } from "./js/facade.js";
import { USES } from "./js/facade.js";
import type { Lots } from "./js/lots.js";
import { chance, choose } from "./js/lots.js";

export interface Rules {
  plots: { narrow: number; wide: number; corner: number; floors: number };
  row: { apart: number; step: readonly number[]; main: number; showpiece: number; leaps: number; calm: number };
  quarters: { at: readonly number[]; reach: number; main: string; guests: string[][] }[];
  corners: string[];
  stones: string[];
  families: unknown;
}
let plots: Rules["plots"], rules: Rules["row"], quarters: Rules["quarters"], corners: string[];
export function useRules(table: Rules): void {
  ({ plots, row: rules, quarters, corners } = table);
  useStyles(table);
}
const PUBLIC = new Set(["school", "station", "lobby", "shared"]);
export const [LEFT, RIGHT] = [16, 32];
export const CORNER = 128;
const BACK = 64;
const CAP = 0.28;
const FLAT_CAP = 0.9;
const STOREY = [2.5, 3.35] as const;
const GROUND = [3.5, 4.2] as const;
const TOUCH = 1.6;
const BEND = 0.45;
const STEPS = [0.4, 0.6, 0.8, 1.05, 1.3];
const LEAPS = [2.7, 3.3, 4.1, 5.2];
type Column = Float32Array | Uint8Array | Uint16Array;
type Part = { of: number; px: number; pz: number; l: number; d: number; turn: -1 | 0 | 1; front: number };
function partsOf(lots: Lots, i: number): Part[] {
  const [long, deep, flags] = [lots.l[i], lots.d[i], lots.front[i]];
  const count = long > plots.wide ? Math.ceil(long / (plots.wide - 0.6)) : 1;
  const each = long / count;
  const sway = Math.max(0, Math.min(0.55, each - plots.narrow, plots.wide - each)) * (lots.seed[i] % 2 ? 1 : -1);
  let at = long / 2;
  return Array.from({ length: count }, (_, k): Part[] => {
    const l = each + (k < count - (count % 2) ? (k % 2 ? -sway : sway) : 0);
    const px = at - l / 2;
    at -= l;
    const [right, left] = [k ? 0 : flags & RIGHT, k < count - 1 ? 0 : flags & LEFT];
    const corner = flags & CORNER;
    const front = (flags & ~(LEFT | RIGHT | CORNER)) | right | left;
    const keep = (value: number) => value | (value & LEFT ? corner : 0);
    if (deep < plots.corner || !(right || left)) return [{ of: i, px, pz: 0, l, d: deep, turn: 0, front: keep(front) }];
    const own = Math.max(plots.narrow, Math.min(8, deep - plots.narrow - (lots.seed[i] % 5) / 4));
    const rest = deep - own;
    const turn = right ? 1 : -1;
    const end = flags & BACK ? (right ? RIGHT : LEFT) : 0;
    const through = right && left ? BACK : 0;
    return [
      { of: i, px, pz: (own - deep) / 2, l, d: own, turn: 0, front: keep(front & ~BACK) },
      {
        of: i,
        px,
        pz: (deep - rest) / 2,
        l: rest,
        d: l,
        turn,
        front: keep((front & ~(LEFT | RIGHT | BACK)) | end | through),
      },
    ];
  }).flat();
}
function splitLots(lots: Lots, stays: (i: number) => boolean, cut = partsOf) {
  const key = (i: number) =>
    Math.floor((lots.x[i] - lots.origin[0]) / 1000) * 64 + Math.floor((lots.z[i] - lots.origin[1]) / 1000);
  const first = new Map<number, Part>();
  const from: Part[] = [];
  for (let i = 0; i < lots.n; i++) {
    if (stays(i)) continue;
    const [one, ...others] = cut(lots, i);
    if (others.length) first.set(i, one);
    from.push(...others);
  }
  from.sort((p, q) => key(p.of) - key(q.of));
  const partValue = (name: string, { of: i, px, pz, l, d, turn, front }: Part) => {
    const [sin, cos] = [lots.sin[i], lots.cos[i]];
    if (name === "x") return lots.x[i] + px * cos - pz * sin;
    if (name === "z") return lots.z[i] + px * sin + pz * cos;
    if (name === "sin") return turn ? turn * cos : sin;
    if (name === "cos") return turn ? -turn * sin : cos;
    return { l, d, front }[name];
  };
  const n = lots.n + from.length;
  const grown = Object.entries(lots).map(([name, list]) => {
    if (!ArrayBuffer.isView(list)) return [name, list];
    const column = list as Column;
    const made = new (column.constructor as new (size: number) => Column)(n);
    made.set(column);
    for (const [i, one] of first) made[i] = partValue(name, one) ?? column[i];
    for (const [k, one] of from.entries())
      made[lots.n + k] =
        name === "seed" ? (column[one.of] + 41 * (k + 1)) % 251 : (partValue(name, one) ?? column[one.of]);
    return [name, made];
  });
  const cells = [...lots.cells];
  for (let k = 0; k < from.length; ) {
    const own = key(from[k].of);
    const start = k;
    while (k < from.length && key(from[k].of) === own) k++;
    cells.push([own, lots.n + start, k - start]);
  }
  const beside = new Map<number, number>();
  for (const [k, one] of from.entries()) {
    if (!one.turn) continue;
    const mate = from.findIndex((o) => o.of === one.of && !o.turn && Math.abs(o.px - one.px) < 0.01);
    const other = mate < 0 ? one.of : lots.n + mate;
    beside.set(lots.n + k, other);
    beside.set(other, lots.n + k);
  }
  return { lots: { ...Object.fromEntries(grown), n, cells } as Lots, beside, parts: from.map(({ of }) => of) };
}
function rowsOf(lots: Lots, list: number[]): number[][] {
  const corner = (i: number, way: 1 | -1) => {
    const [px, pz] = [(way * lots.l[i]) / 2, -lots.d[i] / 2];
    return [lots.x[i] + px * lots.cos[i] - pz * lots.sin[i], lots.z[i] + px * lots.sin[i] + pz * lots.cos[i]];
  };
  const grid = new Map<string, number[]>();
  const spot = (x: number, z: number) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  for (const i of list) {
    const [x, z] = corner(i, 1);
    grid.set(spot(x, z), [...(grid.get(spot(x, z)) ?? []), i]);
  }
  const next = new Map<number, number>();
  const taken = new Set<number>();
  for (const i of list) {
    const [x, z] = corner(i, -1);
    const near = [-4, 0, 4].flatMap((dx) => [-4, 0, 4].flatMap((dz) => grid.get(spot(x + dx, z + dz)) ?? []));
    const found = near
      .filter((o) => o !== i && !taken.has(o) && lots.cos[o] * lots.cos[i] + lots.sin[o] * lots.sin[i] > Math.cos(BEND))
      .map((o) => {
        const [ox, oz] = corner(o, 1);
        return { o, far: Math.hypot(ox - x, oz - z) };
      })
      .filter(({ far }) => far < TOUCH)
      .toSorted((p, q) => p.far - q.far)[0];
    if (!found) continue;
    next.set(i, found.o);
    taken.add(found.o);
  }
  const rows: number[][] = [];
  const seen = new Set<number>();
  for (const i of [...list.filter((one) => !taken.has(one)), ...list]) {
    const row: number[] = [];
    for (let at: number | undefined = i; at !== undefined && !seen.has(at); at = next.get(at)) {
      seen.add(at);
      row.push(at);
    }
    if (row.length) rows.push(row);
  }
  return rows;
}
const within = (v: number, [low, high]: readonly [number, number]) => v >= low - 1e-6 && v <= high + 1e-6;
function heightsFor(eaves: number, cap: number, storey: number, ground: number) {
  const fits = Array.from({ length: plots.floors - 1 }, (_, k) => {
    const floors = k + 2;
    const free = eaves - cap;
    const wanted = (free - ground) / (floors - 1);
    const each = Math.max(STOREY[0], Math.min(STOREY[1], wanted));
    return { floors, storey: each, ground: free - each * (floors - 1) };
  });
  return fits
    .filter((one) => within(one.ground, GROUND))
    .toSorted((p, q) => Math.abs(p.storey - storey) - Math.abs(q.storey - storey))[0];
}
type Before = { style: Style; eaves: number };
type Lot = { seed: number; corner: boolean; own: number; base: number; mate: Style | undefined; low: number | null };
function styleFor(lot: Lot, family: string, variant: Variant, before: Before[]): Before | null {
  const { seed, corner, own, base, mate, low } = lot;
  const near = before.slice(1 - rules.apart).toReversed();
  const roll = (salt: number) => chance(seed, salt);
  const gables = Object.entries(variant.gables) as [Gable, number][];
  const looks = gables.flatMap(([gable, share]) => variant.colours.map((wall) => ({ gable, wall, share })));
  const used = (gable: string | null, wall: string | null) => {
    const at = near.findIndex(({ style }) => (!gable || style.gable === gable) && (!wall || style.wall === wall));
    return at < 0 ? 0 : 1 / (at + 1);
  };
  const look = looks
    .filter(({ gable, wall }) =>
      near.every(({ style }) => style.family !== family || style.gable !== gable || style.wall !== wall),
    )
    .filter(({ wall }) => near[0]?.style.wall !== wall && mate?.wall !== wall)
    .map((one, k) => ({ ...one, cost: 2 * used(null, one.wall) + used(one.gable, null) + roll(700 + k) / one.share }))
    .toSorted((p, q) => p.cost - q.cost)[0];
  if (!look) return null;
  const cap = look.gable === "flat" ? FLAT_CAP : CAP;
  const ground = GROUND[0] + 0.1 + roll(720) * 0.4;
  const from = near[0]?.eaves;
  const both = (list: number[], salt: number) =>
    list.flatMap((step, k) => [step + 0.18 * (roll(salt + k) - 0.5), -step - 0.18 * (roll(salt + 10 + k) - 0.5)]);
  const level = near.slice(0, 2).every(({ eaves }, k, all) => !k || Math.abs(eaves - all[k - 1].eaves) < 1.5);
  const leaps = level && roll(722) < rules.leaps ? both(LEAPS, 780) : [];
  const wanted = base + own + (low ? 0 : (roll(721) - 0.5) * 1.6);
  const tries = low !== null || from === undefined ? [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2] : both(STEPS, 730);
  const start = low === null ? (from ?? wanted) : wanted;
  const ranked = (list: number[], salt: number) =>
    list
      .map((step, k) => ({ eaves: start + step, cost: Math.abs(start + step - wanted) + 1.4 * roll(salt + k) }))
      .toSorted((p, q) => p.cost - q.cost);
  const apart = (eaves: number) => from === undefined || Math.abs(eaves - from) >= rules.step[0];
  const best = [...ranked(low === null ? leaps : [], 860), ...ranked(tries, 880)]
    .filter(({ eaves }) => apart(eaves))
    .map(({ eaves }) => ({ eaves, sizes: heightsFor(eaves - base, cap, variant.storey, ground) }))
    .find(({ sizes }) => sizes && (low === null || sizes.floors === low));
  if (!best?.sizes) return null;
  const free = near.slice(0, 2).every(({ style }) => !style.piece);
  const pieces = variant.pieces.filter((one) => one !== "turret" || corner);
  const calm = roll(752) < rules.calm;
  const shown = free && !calm && roll(750) < (corner ? 0.8 : 1.8 / rules.showpiece);
  const last = near.find(({ style }) => style.piece)?.style.piece;
  const other = pieces.filter((one) => one !== last);
  const piece = shown
    ? corner && pieces.includes("turret")
      ? "turret"
      : other[Math.floor(roll(751) * other.length)]
    : null;
  const one = <T>(list: readonly T[], salt: number) => list[Math.floor(roll(salt) * list.length)];
  const roofs = Object.entries(variant.roofing).flatMap(([sheet, tints]) => tints.map((roof) => ({ sheet, roof })));
  const lately = near.slice(0, 2).map(({ style }) => style.roof);
  const { roof, sheet } = one(roofs.length > 2 ? roofs.filter((each) => !lately.includes(each.roof)) : roofs, 760);
  const chances = { boxes: variant.boxes, balcony: variant.balcony, hoist: variant.hoist ?? 0 };
  const extras = Object.entries(chances)
    .map(([name, share], k) => ({ name, cost: roll(768 + k * 31) / Math.max(1e-6, share) }))
    .filter(({ cost }) => cost < 1 && !calm)
    .toSorted((p, q) => p.cost - q.cost)
    .slice(0, piece ? 1 : 2)
    .map(({ name }) => name);
  const style: Style = {
    ...{ family, variant: variant.id, gable: look.gable, wall: look.wall, ...best.sizes, piece },
    ...{ trim: one(variant.trims, 761), sash: one(variant.sashes, 762), roof, roofing: sheet as Style["roofing"] },
    ...{ pitch: variant.pitch + 0.12 * (roll(763) - 0.5), rows: variant.rows, surround: variant.surround },
    window: {
      share: variant.size[0],
      tall: variant.size[1] + 0.2 * (roll(764) - 0.5),
      bars: Math.floor(roll(765) * 4),
    },
    shutters:
      roll(766) < variant.shutters
        ? { paint: one(variant.paints, 767), closed: Math.floor(roll(753) * 9), missing: Math.floor(roll(754) * 14) }
        : null,
    boxes: extras.includes("boxes")
      ? {
          bloom: Math.floor(roll(769) * 3),
          level: Math.floor(roll(755) * 2),
          from: Math.floor(roll(756) * 2),
          count: 2,
        }
      : null,
    balcony: extras.includes("balcony"),
    anchors: null,
    stacks: roll(773) < variant.stacks,
    hoist: extras.includes("hoist"),
    frame: variant.frame ? one(["cross", "diamond", "brace"] as const, 775) : null,
    jut: variant.jut ?? 0,
    band: variant.band ?? null,
    courses: variant.courses === "each" && !variant.band && roll(777) < 0.5 ? "first" : (variant.courses ?? "none"),
    ...(low === null ? {} : { low: true }),
    ...{ calm, built: builtIn(family, roll(776)), changes: [] },
  };
  return { style, eaves: best.eaves };
}
function familiesOf(x: number, z: number, street: number) {
  const { main, guests } =
    quarters.find(({ at, reach }) => Math.hypot(x - at[0], z - at[1]) < reach) ?? quarters[quarters.length - 1];
  return { main, guests: guests[street % guests.length] };
}
const seedAt = (lots: Lots, i: number) =>
  Math.imul(lots.seed[i] + 1, 7919) + Math.round(lots.x[i] * 4) * 31 + Math.round(lots.z[i] * 4);
function streetOf(lots: Lots, i: number) {
  const a = Math.round((Math.atan2(lots.sin[i], lots.cos[i]) / Math.PI) * 6);
  const turn = (((a % 6) + 6) % 6) * (Math.PI / 6);
  const front = lots.d[i] / 2 + 8;
  const [x, z] = [lots.x[i] + front * lots.sin[i], lots.z[i] - front * lots.cos[i]];
  return Math.floor(chance(Math.round((z * Math.cos(turn) - x * Math.sin(turn)) / 40) * 13 + (a % 6), 811) * 997);
}
export type Dressed = {
  lots: Lots;
  fabrics: Fabric[];
  styles: Map<number, Style>;
  parents?: Map<number, number>;
};
export function dressLots(
  lots: Lots,
  fabrics: Fabric[],
  wanted: (i: number) => boolean,
  groundAt: (x: number, z: number) => number,
  isLow: (i: number) => boolean = () => false,
): Dressed {
  const listed = (i: number) => wanted(i) && lots.floors[i] <= plots.floors && !PUBLIC.has(USES[lots.use[i]]);
  const { lots: parts, beside, parts: from } = splitLots(lots, (i) => !listed(i));
  const list = Array.from({ length: parts.n }, (_, i) => i).filter((i) => i >= lots.n || listed(i));
  const all = [...fabrics, ...FABRICS];
  const styles = new Map<number, Style>();
  for (const row of rowsOf(parts, list)) {
    const before: Before[] = [];
    for (const i of row) {
      const seed = seedAt(parts, i);
      const corner = (parts.front[i] & CORNER) > 0;
      const { main, guests } = familiesOf(parts.x[i], parts.z[i], streetOf(parts, row[0]));
      const open = guests.filter((one) => corner || !corners.includes(one));
      const roll = chance(seed, 801);
      const guest = open[Math.floor(((roll - rules.main) / (1 - rules.main)) * open.length)];
      const first = roll < rules.main || !guest ? main : guest;
      const front = parts.d[i] / 2;
      const base = groundAt(parts.x[i] + front * parts.sin[i], parts.z[i] - front * parts.cos[i]);
      const floors = Math.max(2, parts.floors[i]);
      const mate = styles.get(beside.get(i) ?? -1);
      const lot = {
        seed,
        corner,
        mate,
        base,
        low: isLow(i) ? parts.floors[i] : null,
        own: 3.8 + (floors - 1) * 2.85 + CAP,
      };
      let made: Before | null = null;
      for (const family of [first, main, ...open]) {
        const weights = Object.fromEntries(FAMILIES[family].map(({ share }, k) => [k, share]));
        const chosen = Number(choose(weights, chance(seed, 802)));
        const order = [FAMILIES[family][chosen], ...FAMILIES[family]];
        for (const variant of order) made ??= styleFor(lot, family, variant, before);
      }
      if (!made) throw new Error(`no style fits lot ${i}`);
      before.push(made);
      styles.set(i, made.style);
      parts.floors[i] = made.style.floors;
      parts.fabric[i] = all.findIndex(({ id }) => id === made?.style.variant);
    }
    const plain = before.map(({ style }) => style);
    const fire = fireIn(seedAt(parts, row[0]), row.length, Math.max(...plain.map(({ built }) => built)));
    for (const [k, i] of row.entries()) {
      const around = {
        ...{ before: plain[k - 1], after: plain[k + 1], wide: parts.l[i] },
        busy:
          Math.hypot(parts.x[i] - streets.streets.at[0], parts.z[i] - streets.streets.at[1]) < streets.streets.reach,
        fire: fire && Math.abs(fire.at - k) < 2 ? fire.year : null,
      };
      const seed = seedAt(parts, i);
      styles.set(i, folded(seed, plain[k], changesFor(seed, plain[k], around)));
    }
  }
  return { lots: parts, fabrics: all, styles, parents: new Map(from.map((of, k) => [lots.n + k, of])) };
}
