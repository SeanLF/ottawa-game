import type * as THREE from "three";
import { CELL, me, name, uni } from "../core";
import { drives } from "../roads";
import type { Post } from "../room";
import { world } from "../world";
import { past } from "../old/shader";
import { keeps } from "../old/look.json";
import { covers } from "./covers";
import { fenced } from "../courts/yards";
import bare from "./bare.json";
import { barrier, type Line, panels, run, without } from "./fences";
import { atWater, skateway } from "../water/skateway";
import { ALWAYS, grouped, type Part, POOL, type Stand } from "./parts";
import { inMonth, monthsOf, standing, under } from "./pieces";
import { signalParts, signalStands } from "./signals";
import { benched } from "./seats";
import { type Group, stage } from "./stage";
import { lines, type Row, stock } from "./stock";

interface Block { i: number; j: number; posts: (Post & { dream: boolean; live?: () => boolean })[]; pools?: Float32Array; things?: Float32Array }
/** What the streets outside the built blocks hand in: things by name, and board fences from end to end with their height. */
export type Lent = [name: string, x: number, y: number, face: number, seed: number];
export type Board = [ax: number, ay: number, bx: number, by: number, high: number];
/** Places where a survey shows fences that do not stand there. */
const BARE: readonly { x: number; y: number; far: number }[] = bare;
const MOVED = 5, WIDEST = 1500, DUG: Record<string, number> = { hydrant: 4, stop: 7, shelter: 7 };
const there = ({ city, months, old }: Pick<Group, "city" | "months" | "old">, x: number, y: number): boolean => {
  if (!inMonth(months, world.get().month)) return false;
  if (past()) return old === true;
  if (!city) return true;
  const w = uni.uWave.value, inside = Math.hypot(x - w.x, y - w.y) < w.z - 22;
  return (city === 2) === (w.w > 0.5 ? inside : !inside);
};
const cell = (x: number, y: number) => name(Math.floor(x / CELL), Math.floor(y / CELL));
export const furniture = async (scene: THREE.Scene, blocks: Map<string, Block>, height: (x: number, y: number) => number | null, holds: (x: number, y: number, what: string) => boolean = () => false) => {
  const [{ data, shapes }, fences] = await Promise.all([stock(), lines().catch(() => null), drives(), skateway.catch(() => null)]), wall = barrier(), drawn = fences?.names.every((n) => shapes.has(n)) ?? false, { kinds = [], rows = {} } = data, set = stage(scene, shapes), lids = covers(scene, data.covers ?? {}, height), here = new Map<string, { parts: Part[]; stands: Stand[] }>(), up = new Map<Block, Group[]>();
  const tops = new Map([...shapes].map(([name, { near }]) => { near.computeBoundingBox(); return [name, near.boundingBox?.max.y ?? Infinity]; }));
  for (const kind of kinds) { kind.low = under(kind, (shape) => tops.get(shape) ?? Infinity); kind.old = keeps.includes(kind.name); }
  const left = (key: string): Row[] => (rows[key] ?? []).filter(([kind, x, y]) => !holds(x, y, kinds[kind].name));
  const at = (key: string) => { const had = here.get(key); if (had) return had; const made = standing(kinds, left(key)), [i, j] = key.split(",").map(Number); here.set(key, made); for (const l of drawn && fences ? fenced(key, fences.rows[key] ?? [], fences.names).flatMap((l) => without(l, i, j, (x, y) => atWater(x, y) || BARE.some((b) => Math.hypot(x - b.x, y - b.y) < b.far))) : []) { made.parts.push(...panels(l, i, j, fences?.names ?? [])); wall.add(run(l, i, j)); } return made; };
  for (const p of signalParts(data.signals)) at(cell(...(p.foot ?? [p.x, p.y]))).parts.push(p);
  for (const s of signalStands(data.signals)) at(cell(s.x, s.y)).stands.push(s);
  const guests = new Map<string, { groups: Group[]; stands: Stand[]; wall: ReturnType<typeof barrier> }>();
  const lend = (key: string, things: readonly Lent[], boards: readonly Board[]): void => {
    const { parts, stands } = standing(kinds, things.flatMap(([called, ...at]): Row[] => { const kind = kinds.findIndex((k) => k.name === called); return kind < 0 ? [] : [[kind, ...at]]; })), own = barrier(), [i, j] = key.split(",").map(Number), shape = drawn ? fences?.names.indexOf("fence_board") ?? -1 : -1, cm = (v: number) => Math.round(v * 100);
    for (const [ax, ay, bx, by, high] of shape < 0 ? [] : boards.filter(([ax, ay, bx, by]) => !atWater((ax + bx) / 2, (ay + by) / 2))) { const l: Line = [shape, cm(high), cm(Math.abs(ax + by)) % 9973, cm(ax - i * CELL), cm(ay - j * CELL), cm(bx - ax), cm(by - ay)]; parts.push(...panels(l, i, j, fences?.names ?? [])); own.add(run(l, i, j)); }
    guests.set(key, { groups: grouped(parts, (x, y) => height(x, y) ?? 0), stands, wall: own });
    stale = true;
  };
  const back = (key: string): void => { stale = guests.delete(key) || stale; };
  let last = { x: 1e9, y: 1e9, lift: 0, wave: 0, month: 0, night: false, old: false }, stale = true, shown = 0;
  const step = (): void => {
    lids.step();
    for (const b of up.keys()) if (blocks.get(name(b.i, b.j)) !== b) { up.delete(b); stale = true; }
    for (const [key, b] of blocks) {
      if (up.has(b)) continue;
      const { parts, stands } = at(key);
      const groups = grouped(parts, (x, y) => height(x, y) ?? 0), lights = groups.filter((g) => g.shape === POOL && g.city !== 2);
      up.set(b, groups);
      b.things = Float32Array.from(left(key).flatMap(([kind, x, y]) => { const what = DUG[kinds[kind].name]; return what ? [x, y, 0, what, 0, 0, 0] : []; }));
      b.pools = Float32Array.from(lights.flatMap((g) => [...g.places]));
      for (const s of stands) b.posts.push({ x: s.x, y: s.y, r: s.r, low: s.low, dream: false, live: () => there(s, s.x, s.y) });
      if (parts.length) stale = true;
    }
    const wave = Math.min(WIDEST, uni.uWave.value.z), { month } = world.get(), night = uni.uNight.value > 0.03, old = past();
    if (!stale && wave === last.wave && month === last.month && night === last.night && old === last.old && Math.hypot(me.x - last.x, me.y - last.y, me.lift - last.lift) < MOVED) return;
    last = { x: me.x, y: me.y, lift: me.lift, wave, month, night, old };
    stale = false;
    shown = set.show([...up.values(), ...Array.from(guests.values(), (g) => g.groups)].flat(), me.x, me.y, me.lift, night, there);
  };
  const posts = (x: number, y: number, room: number): Post[] => {
    const out: Post[] = there({ city: 1, months: ALWAYS }, x, y) ? wall.posts(x, y, room) : [], lent = guests.size ? guests.get(cell(x, y)) : undefined;
    if (!lent) return out;
    for (const s of lent.stands) if (Math.abs(s.x - x) < room + s.r && Math.abs(s.y - y) < room + s.r && there(s, s.x, s.y)) out.push(s);
    if (there({ city: 1, months: ALWAYS }, x, y)) out.push(...lent.wall.posts(x, y, room));
    return out;
  };
  benched((x, y) => [...up].flatMap(([b, groups]) => (Math.abs((b.i + 0.5) * CELL - x) < CELL && Math.abs((b.j + 0.5) * CELL - y) < CELL ? groups : [])).concat([...guests.values()].flatMap((g) => g.groups)), there);
  /** The terrace tables that stand on the shown blocks this month. */
  const patios = (): { x: number; y: number; face: number; seed: number }[] => [...up.keys()].flatMap((b) => (rows[name(b.i, b.j)] ?? []).filter(([kind, x, y]) => kinds[kind].name.startsWith("patio") && there({ city: kinds[kind].city, months: kinds[kind].months ? monthsOf(kinds[kind].months) : ALWAYS }, x, y)).map(([, x, y, face, seed]) => ({ x, y, face, seed })));
  return { step, posts, lend, back, patios, list: { kinds, rows }, shown: () => shown, beds: set.beds, lids: lids.mesh };
};
