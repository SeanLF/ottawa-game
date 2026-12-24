import type { World } from "../chrome";
import { sunWay } from "../core";
import known from "./known.json";
import { nearestOn, type Spot } from "./photos";

export interface Deck { P: [number, number, number][]; W: number; name: string }
export type Road = [string, number[]];
export interface Landmark { name: string; mx: number; my: number; r: number }
export interface Plan { spot(): Spot; towards?(from: Spot): Spot; tilt?: number; needs: Spot[] }
export interface Place { name: string; also: string; kind: "landmark" | "street"; far(from: Spot): number; plan(): Plan }

export const landmarks: Promise<Landmark[]> = fetch("/models/index.json").then((r) => r.json()).then((l: Landmark[]) => {
  const largest = new Map<string, Landmark>();
  for (const m of l) if (m.r > (largest.get(m.name)?.r ?? 0)) largest.set(m.name, m);
  return [...largest.values()];
});
export const english = (name: string) => name.replace(/^Pont (?:de la |du |d'|)(.+?)(?: Bridge)?$/, "$1 Bridge");
export const deckName = (decks: Deck[], { x, y }: Spot) => {
  for (const d of decks) for (let k = 1; k < d.P.length; k += 1) {
    const p = nearestOn(d.P[k - 1][0], d.P[k - 1][1], d.P[k][0], d.P[k][1], x, y);
    if (Math.hypot(p.x - x, p.y - y) < d.W) return english(d.name);
  }
  return "";
};
export const away = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const clear = (world: World, p: Spot): Spot => { const [x, y] = world.clearSpot(p.x, p.y); return { x, y }; };
export const spotOn = (world: World, p: Spot): Plan => ({
  spot: () => {
    const at = clear(world, p);
    if (away(at, p) < 1) return at;
    const road = nearest(world.roads().map(([, line]) => line), p);
    return road.far < 90 ? clear(world, road) : at;
  },
  needs: [p],
});

const sunny = Math.atan2(-sunWay.z, sunWay.x);
export const viewOf = (world: World, { mx, my, r }: Landmark): Plan => {
  const free = (x: number, y: number) => away(clear(world, { x, y }), { x, y }) === 0;
  const spot = () => {
    const roads = world.roads().map(([, line]) => line).filter((c) => c.some((v, k) => k % 2 === 0 && Math.hypot(v - mx, c[k + 1] - my) < r + 200));
    let best: Spot = { x: mx + Math.cos(sunny) * (r + 60), y: my + Math.sin(sunny) * (r + 60) }, most = -Infinity;
    for (const back of [60, 35, 95]) for (let k = 0; k < 16; k += 1) {
      const a = sunny + k * Math.PI / 8, c = Math.cos(a), s = Math.sin(a), at = (d: number): [number, number] => [mx + c * (r + d), my + s * (r + d)];
      if (!free(...at(back))) continue;
      let open = 1;
      for (let d = back - 4; d > 6 && open; d -= 4) if (!free(...at(d))) open = 0;
      const road = nearest(roads, { x: at(back)[0], y: at(back)[1] }).far < 14 ? 0.8 : 0, score = open * 3 + Math.cos(a - sunny) + road - Math.abs(back - 60) / 120;
      if (score > most) [best, most] = [{ x: at(back)[0], y: at(back)[1] }, score];
    }
    return best;
  };
  return { spot, towards: () => ({ x: mx, y: my }), tilt: 0.16, needs: [{ x: mx, y: my }] };
};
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
  const way = p.dx * Math.cos(me.look) + p.dy * Math.sin(me.look) < 0 ? -1 : 1;
  return { ...spotOn(world, p), towards: (from) => ({ x: from.x + p.dx * way, y: from.y + p.dy * way }) };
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
