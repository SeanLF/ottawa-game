import type { Dormer } from "./dormers.ts";
import { dormersOf } from "./dormers.ts";
import type { House } from "./house-styles.ts";
import { chance } from "./js/lots.js";
import { ROOF_SLOT } from "./material-slots.ts";
import type { Point } from "./mesh-writer.ts";
import { inFrame } from "./mesh-writer.ts";
import type { Roof } from "./roof.ts";
import { facetsOf, floorOf, heightAt, planeOf, roofOf } from "./roof.ts";
import { LINES, TERRACE } from "./roof-pieces.ts";
import { sideFrame } from "./side-frame.ts";
import { timberRoof } from "./timber-plan.ts";

export type Stand = {
  piece: string;
  at: Point;
  tint: string;
  turn?: number;
  yaw?: number;
  roll?: number;
  scale?: Point;
};
type Stack = { side: 1 | 3; at: number; back: number; foot: number; aerial: number | null };
type Chimneys = { aerial: number | null; brick: string | null; stacks: Stack[] };
export type OnRoof = {
  flat: Stand[];
  pitched: Stand[][];
  chimneys: Chimneys;
  pots: number;
  hut: { tint: string; turn: number };
};
type Beside = { mesh: string; at: Point; turn?: number; tint?: string };
type Want = {
  mesh: string;
  size: readonly [wide: number, deep: number];
  tint?: string;
  square?: boolean;
  yaw?: number;
  beside?: Beside[];
};
type Box = { x: number; z: number; w: number; d: number };
const [EDGE, FRONT, APART] = [0.25, 1.2, 0.35];
const STEEP = 1.3;
const TINS = ["#a7aaa6", "#8f938f", "#b9b8b0", "#73787a"];
const GAS = "#b08f2c";
const BRICKS = ["#8f4f3b", "#7a4a3a", "#a06a4c"];
const DISHES = ["#d4d4cf", "#b4b6b3", "#77797a"];
const FENCES = ["#7a2f28", "#3f4a44", "#8a7f70", "#d8d3c6"];
const CLOTHS = ["#7a2f28", "#2f4f43", "#d9cfb8", "#33475a"];
const SATELLITES = [189, 201, 223];
const CAMP_FORTUNE = 304;
const COOKING = new Set(["food", "late", "workshop"]);
export const turned = ([u, , out]: Point, degrees: number) => {
  const [sin, cos] = [Math.sin, Math.cos].map((wave) => wave((degrees * Math.PI) / 180));
  return [out * sin - u * cos, -u * sin - out * cos] as const;
};
function flatOf(b: House, roof: Roof): Stand[] {
  if (roof.slopes.length || b.roof.kind === "saw" || b.style?.garden) return [];
  const all: Stand[] = [];
  let salt = 300;
  const roll = () => chance(b.seed, salt++);
  const one = <T>(list: readonly T[]) => list[Math.floor(roll() * list.length)];
  const { inset, y: floor } = floorOf(b);
  const [w, d] = [b.width / 2, b.depth / 2];
  const stand = (mesh: string, [x, y, z]: Point, tint: string, way: { turn?: number; yaw?: number }) =>
    all.push({ piece: mesh, at: [w - x, floor + y, -d - z], tint, ...way });
  const taken: Box[] = [];
  const { x, z, width, depth, height, masonry } = b.topper;
  if (height && !masonry) taken.push({ x, z, w: width / 2 + 0.6, d: depth / 2 + 0.9 });

  const area = b.width * b.depth;
  const trade = b.use !== "home" && b.use !== "shared";
  const cooks = COOKING.has(b.use);
  const washing = (k: number): Beside => ({
    mesh: `washing_${Math.floor(roll() * 2)}`,
    at: [0, LINES.high, LINES.out[k]],
    turn: roll() < 0.5 ? 0 : 180,
  });
  const wants: Want[] = [];
  const more = (count: number, want: () => Want) => {
    for (let k = 0; k < Math.floor(count + roll()); k++) wants.push(want());
  };
  if (area > 60)
    more(trade ? 0.1 : 0.15, () => ({
      ...{ mesh: "terrace", size: [TERRACE.wide + 0.2, TERRACE.deep + 0.2], tint: one(FENCES), square: true },
      beside: [
        { mesh: "chair_muskoka", at: [0.75, TERRACE.floor, 0.35], turn: 24, tint: one(CLOTHS) },
        { mesh: "chair_muskoka", at: [-0.75, TERRACE.floor, 0.3], turn: -22, tint: one(CLOTHS) },
        { mesh: "table_muskoka", at: [0, TERRACE.floor, 0.55], tint: "#d8d3c6" },
        ...(roll() < 0.6 ? [{ mesh: "parasol", at: [0, TERRACE.floor, -0.55] as Point, tint: one(CLOTHS) }] : []),
      ],
    }));
  more(trade ? 0.1 : 0.28, () => ({
    ...{ mesh: "clothesPosts", size: [LINES.long + 0.4, 1.4], tint: "#8d918e", square: true },
    beside: roll() < 0.7 ? [washing(0), washing(1)] : [washing(1)],
  }));
  if (!height) more(0.9, () => ({ mesh: "hatch", size: [1.1, 0.9] }));
  more(cooks ? 0.65 : 0.05, () => ({ mesh: "duct", size: [3.2, 0.9], tint: "#ffffff" }));
  more(trade ? 0.7 + area / 220 : area / 900, () => ({ mesh: "unit", size: [2.1, 1.9] }));
  more(0.35 + area / 400, () => ({ mesh: "skylight", size: [1.5, 1.5], tint: "#7d8280", square: true }));
  more(b.use === "food" ? 1.3 : 0.15, () => ({ mesh: "fan", size: [1.1, 1.1] }));
  more(0.8, () => ({
    mesh: roll() < 0.6 ? "exterior_aircon_unit" : "exterior_aircon_unit_rusted",
    size: [0.9, 0.7],
    tint: "#ffffff",
  }));
  more(trade ? 0.7 : 0.2, () => ({ mesh: "gasPipe", size: [3.2, 0.4], tint: roll() < 0.6 ? GAS : "#7f8280" }));
  more(0.35, () => ({ mesh: "turbine", size: [0.6, 0.6] }));
  more(0.6 + area / 200, () => ({ mesh: "ventCap", size: [0.5, 0.5] }));
  more(0.8 + area / 90, () => ({ mesh: roll() < 0.7 ? "ventLow" : "ventHigh", size: [0.35, 0.35] }));
  more(0.42, () => ({ mesh: "aerial", size: [1.4, 1.4], yaw: CAMP_FORTUNE + 8 * roll() - 4 }));
  more(trade ? 0.3 : 0.45, () => ({ mesh: "dish", size: [0.9, 0.9], yaw: one(SATELLITES), tint: one(DISHES) }));

  for (const { mesh, size, tint = one(TINS), square, yaw, beside = [] } of wants)
    for (let n = 0; n < 8; n++) {
      const turn = 90 * Math.floor(roll() * 4);
      const [wide, deep] = turn % 180 ? size.toReversed() : size;
      const [rx, rz] = [w, d].map((v, k) => v - inset - EDGE - [wide, deep][k] / 2);
      const front = Math.min(rz, d - inset - FRONT - deep / 2);
      const spot = { x: rx * (2 * roll() - 1), z: -front + (rz + front) * roll(), w: wide / 2, d: deep / 2 };
      if (rx < 0 || front < 0) continue;
      const free = (o: Box) =>
        Math.abs(o.x - spot.x) > o.w + spot.w + APART || Math.abs(o.z - spot.z) > o.d + spot.d + APART;
      if (!taken.every(free)) continue;
      taken.push(spot);
      stand(mesh, [spot.x, 0, spot.z], tint, yaw ? { yaw } : { turn: turn + (square ? 0 : 3 * roll() - 1.5) });
      for (const { mesh: other, at, turn: way = 0, tint: paint = "#ffffff" } of beside) {
        const [dx, dz] = turned(at, turn);
        stand(other, [spot.x + dx, at[1], spot.z + dz], paint, { turn: turn + way });
      }
      break;
    }
  return all;
}
const swing = (roll: () => number) => CAMP_FORTUNE + 8 * roll() - 4;
function stacksOf(b: House, roof: Roof): Stack[] {
  if (b.style && !b.style.stacks) return [];
  if (b.roof.kind === "saw" || (!b.style && b.walls.body !== "brick" && b.walls.body !== "stone")) return [];
  let salt = 3100;
  const roll = () => chance(b.seed, salt++);
  const [w, d] = [b.width / 2, b.depth / 2];
  const flat = !roof.slopes.length;
  const { x, z, height } = b.topper;
  const share = flat ? 0.6 : height ? 0.2 : 0.55;
  return ([1, 3] as const).flatMap((side) => {
    const at = (side === 1 ? 1 : -1) * (w - 0.32);
    const back = flat ? (roll() - 0.4) * d : (roll() - 0.5) * 0.3 * d;
    const there =
      (roll() < share || (b.style && roof.slopes.length > 0)) &&
      b.sides[side].face === "party" &&
      !roof.slopes.includes(side);
    if (!there || Math.hypot(at - x, back - z) < 1.6) return [];
    return [{ side, at, back, foot: flat ? b.eaves : heightAt(b, roof, at, back), aerial: null }];
  });
}
function chimneysOf(b: House, roof: Roof): Chimneys {
  if (b.roof.kind === "saw") return { aerial: null, brick: null, stacks: [] };
  let salt = 3000;
  const roll = () => chance(b.seed, salt++);
  const { height, masonry } = b.topper;
  const aerial = height && masonry && roll() < 0.35 ? swing(roll) : null;
  const brick = b.walls.body === "stone" ? BRICKS[Math.floor(roll() * BRICKS.length)] : null;
  const stacks = stacksOf(b, roof).map((one) => ({ ...one, aerial: roll() < 0.22 ? swing(roll) : null }));
  return { aerial, brick, stacks };
}
function pitchedOf(b: House, roof: Roof, side: number, dormers: Dormer[]): Stand[] {
  if (!roof.slopes.includes(side) || b.roof.kind === "saw") return [];
  const all: Stand[] = [];
  const frame = sideFrame(b, side);
  let salt = 340 + side * 40;
  const roll = () => chance(b.seed, salt++);
  const tint = TINS[Math.floor(roll() * TINS.length)];
  const rear = side > 1;
  const chimney = b.topper;
  for (const facet of facetsOf(b, roof)) {
    if (facet.side !== side || dormers.some(({ reach: [low] }) => low < facet.to[0] - 1e-6 && low >= facet.from[0]))
      continue;
    const { slope, at } = planeOf(b, roof, facet);
    const [low, high] = [facet.from[0], facet.to[0]];
    if (slope > STEEP || high - low < 2.4) continue;
    const ends = [(side + 1) % 4, (side + 3) % 4].map((o) => roof.slopes.includes(o));
    const spot = (share: number, reach: number) => {
      const [from, to] = [ends[0] ? reach : 0, b.sides[side].width - (ends[1] ? reach : 0)];
      if (to - from < 2.2) return null;
      const u = from + 0.9 + (to - from - 1.8) * share;
      const [x, , z] = inFrame(frame, u, 0, -reach);
      if (Math.abs(x - chimney.x) < chimney.width / 2 + 0.7 && Math.abs(z - chimney.z) < chimney.depth / 2 + 0.7)
        return null;
      return [u, at([x, z])[1], -reach] as const;
    };
    const flat = { roll: (-Math.atan(slope) * 180) / Math.PI };
    const add = (piece: string, share: number, reach: number, paint: string, more?: typeof flat, sunk = 0) => {
      const where = spot(share, reach);
      if (where) all.push({ piece, at: [where[0], where[1] - sunk, where[2]], tint: paint, ...more });
    };
    const { width } = b.sides[side];
    if (ROOF_SLOT[b.roof.roofing] === "slate" && (rear || roll() < 0.3)) {
      const many = Math.max(1, Math.round(width / 6.5));
      for (let k = 0; k < many; k++) add("louvre", many > 1 ? k / (many - 1) : 0.5, high - 0.85, tint, flat);
    }
    if (slope > 0.25 && roll() < (rear ? 0.5 : 0.28)) {
      const [many, first, reach] = [1 + Math.floor(roll() * 2.4), 0.1 + 0.5 * roll(), low + (high - low) * 0.52];
      for (let k = 0; k < many; k++) add("roofWindow", first + (k * 1.7) / width, reach, "#7d8280", flat);
    }
    if (roll() < (rear ? 0.9 : 0.35))
      add("ventHigh", roll(), low + (high - low) * (0.6 + 0.2 * roll()), tint, undefined, 0.12 + 0.1 * slope);
    if (rear && roll() < 0.5) add("ventCap", roll(), low + (high - low) * 0.72, tint, undefined, 0.02 + 0.24 * slope);
  }
  return all;
}
export function onRoofOf(b: House): OnRoof {
  const roof = roofOf(b);
  const dormers = dormersOf(b, roof);
  return {
    flat: b.style?.timber ? timberRoof(b, b.style.timber) : flatOf(b, roof),
    pitched: b.sides.map((_, side) => pitchedOf(b, roof, side, dormers)),
    chimneys: chimneysOf(b, roof),
    pots: chance(b.seed, 91) < 0.5 ? 1 : 2,
    hut: {
      tint: TINS[Math.floor(chance(b.seed, 298) * TINS.length)],
      turn: chance(b.seed, 299) < 0.5 ? 180 : 90 * Math.floor(chance(b.seed, 297) * 4),
    },
  };
}
