import { type Deck, holds } from "../decks";
import type { World } from "../chrome";
import { CELL, name, sunWay } from "../core";
import { roomy } from "../landing";
import type { Home } from "./address";
import known from "./known.json";

export interface Spot { x: number; y: number }
export const nearestOn = (ax: number, ay: number, bx: number, by: number, x: number, y: number): Spot => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return { x: ax + dx * t, y: ay + dy * t };
};

export type Road = [string, number[]];
export interface Landmark { name: string; mx: number; my: number; r: number }
export interface Plan { spot(): Spot; towards?(from: Spot): Spot; tilt?: number; needs: Spot[] }
export interface Place { name: string; also: string; kind: "landmark" | "street" | "address"; far(from: Spot): number; plan(): Plan }

export const landmarks: Promise<Landmark[]> = fetch("/models/index.json").then((r) => r.json()).then((l: Landmark[]) => {
  const largest = new Map<string, Landmark>();
  for (const m of l) if (m.r > (largest.get(m.name)?.r ?? 0)) largest.set(m.name, m);
  return [...largest.values()];
});
export const english = (name: string) => name.replace(/^Pont (?:de la |du |d'|)(.+?)(?: Bridge)?$/, "$1 Bridge");
export const deckName = (decks: Deck[], { x, y }: Spot) => {
  const d = decks.find((k) => k.name && holds(k.rings, x, y));
  return d ? english(d.name) : "";
};
export const away = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
export const loaded = (world: World, p: Spot) => world.tiles.has(name(Math.floor(p.x / CELL), Math.floor(p.y / CELL)));
const clear = (world: World, p: Spot): Spot => { const [x, y] = world.clearSpot(p.x, p.y); return { x, y }; };
const along = (world: World, p: Way) => {
  const long = Math.hypot(p.dx, p.dy) || 1, dx = p.dx / long, dy = p.dy / long, way = dx * Math.cos(world.me.look) + dy * Math.sin(world.me.look) < 0 ? -1 : 1;
  const view = ({ x, y }: Spot, w: number) => { let d = 0; while (d < 90 && !(loaded(world, { x: x + dx * w * d, y: y + dy * w * d }) && world.solid(x + dx * w * d, y + dy * w * d))) d += 3; return d; };
  return (from: Spot): Spot => { const w = view(from, way) < 60 && view(from, -way) > view(from, way) ? -way : way; return { x: from.x + dx * w, y: from.y + dy * w }; };
};
export const spotOn = (world: World, p: Spot): Plan => {
  const road = nearest(world.roads().map(([, line]) => line), p), onRoad = road.far < 8, plan: Plan = { spot: () => clear(world, p), needs: [p] };
  if (onRoad) return { ...plan, spot: () => clear(world, road), towards: along(world, road) };
  return { ...plan, spot: () => world.solid(p.x, p.y) && loaded(world, p) && road.far < 90 ? clear(world, road) : clear(world, p), towards: (from) => away(from, road) < 8 ? along(world, road)(from) : { x: from.x + Math.cos(world.me.look), y: from.y + Math.sin(world.me.look) } };
};

const sunny = Math.atan2(-sunWay.z, sunWay.x);
export const homeOf = (world: World, { name, x, y }: Home): Place => ({ name, also: "", kind: "address", far: (from) => away(from, { x, y }), plan: () => {
  const road = nearest(world.roads().map(([, line]) => line), { x, y });
  return { spot: () => clear(world, road.far < 60 ? road : { x, y }), towards: () => ({ x, y }), tilt: 0.12, needs: [{ x, y }, road] };
} });
export const viewOf = (world: World, { mx, my, r }: Landmark): Plan => {
  const hard = (x: number, y: number) => loaded(world, { x, y }) && world.solid(x, y);
  const spot = () => {
    const roads = world.roads().map(([, line]) => line).filter((c) => c.some((v, k) => k % 2 === 0 && Math.hypot(v - mx, c[k + 1] - my) < r + 200));
    let best: Spot = { x: mx + Math.cos(sunny) * (r + 60), y: my + Math.sin(sunny) * (r + 60) }, most = -Infinity;
    for (const back of [60, 35, 95]) for (let k = 0; k < 16; k += 1) {
      const a = sunny + k * Math.PI / 8, c = Math.cos(a), s = Math.sin(a), at = (d: number): [number, number] => [mx + c * (r + d), my + s * (r + d)];
      if (!roomy(hard, ...at(back))) continue;
      let open = 1;
      for (let d = back - 4; d > 6 && open; d -= 4) if (hard(...at(d))) open = 0;
      const road = nearest(roads, { x: at(back)[0], y: at(back)[1] }).far < 14 ? 0.8 : 0, score = open * 3 + Math.cos(a - sunny) + road - Math.abs(back - 60) / 120;
      if (score > most) [best, most] = [{ x: at(back)[0], y: at(back)[1] }, score];
    }
    return best;
  };
  return { spot, towards: () => ({ x: mx, y: my }), tilt: 0.16, needs: [{ x: mx, y: my }] };
};
interface Way extends Spot { dx: number; dy: number }
const nearest = (lines: number[][], { x, y }: Spot) => {
  let best = { x, y, dx: 1, dy: 0 }, least = Infinity;
  for (const c of lines) for (let k = 2; k < c.length; k += 2) {
    const p = nearestOn(c[k - 2], c[k - 1], c[k], c[k + 1], x, y), q = away(p, { x, y });
    if (q < least) [best, least] = [{ ...p, dx: c[k] - c[k - 2], dy: c[k + 1] - c[k - 1] }, q];
  }
  return { ...best, far: least };
};
const onStreet = (world: World, lines: number[][]): Plan => {
  const { me } = world, long = (c: number[]) => c.reduce((s, _, k) => k > 1 && k % 2 === 0 ? s + Math.hypot(c[k] - c[k - 2], c[k + 1] - c[k - 1]) : s, 0);
  let p = nearest(lines, me);
  if (p.far < 40) { const c = lines.reduce((a, b) => long(b) > long(a) ? b : a), k = Math.floor(c.length / 4) * 2; p = nearest(lines, { x: c[k], y: c[k + 1] }); }
  return { spot: () => clear(world, p), towards: along(world, p), needs: [p] };
};
export const placesOf = (world: World, marks: Landmark[]): Place[] => {
  const streets = new Map<string, number[][]>();
  for (const [name, line] of world.roads()) { const n = english(name), lines = streets.get(n); if (lines) lines.push(line); else streets.set(n, [line]); }
  return [
    ...known.map(({ name, also, at: [x, y], see: [sx, sy] }): Place => ({ name, also, kind: "landmark", far: (from) => away(from, { x, y }), plan: () => ({ spot: () => clear(world, { x, y }), towards: () => ({ x: sx, y: sy }), tilt: 0.1, needs: [{ x, y }] }) })),
    ...marks.map((m): Place => ({ name: m.name, also: /^(Centre|East|West) Block$|^Peace Tower$/.test(m.name) ? "Parliament Hill" : "", kind: "landmark", far: (from) => away(from, { x: m.mx, y: m.my }), plan: () => viewOf(world, m) })),
    ...[...streets].map(([name, lines]): Place => ({ name, also: "", kind: "street", far: (from) => nearest(lines, from).far, plan: () => onStreet(world, lines) })),
  ];
};
const fold = (s: string) => s.normalize("NFD").replace(/[\p{M}'’]/gu, "").toLowerCase();
export const find = (places: Place[], text: string, from: Spot, most = 7) => {
  const q = fold(text).trim(), words = q.split(/\s+/);
  const rank = (p: Place) => {
    if (!q) return p.kind === "landmark" ? 0 : -1;
    const name = fold(p.name), all = fold(`${p.name} ${p.also}`).split(/[\s,-]+/);
    if (name.startsWith(q)) return 0;
    return words.every((w) => all.some((a) => a.startsWith(w))) ? 1 : name.includes(q) ? 2 : -1;
  };
  return places.map((p) => ({ p, rank: rank(p) })).filter((o) => o.rank >= 0).map((o) => ({ ...o, far: o.p.far(from) }))
    .sort((a, b) => Number(a.rank > 1) - Number(b.rank > 1) || a.p.kind.localeCompare(b.p.kind) || a.rank - b.rank || a.far - b.far).slice(0, most).map(({ p, far }) => ({ place: p, far }));
};
