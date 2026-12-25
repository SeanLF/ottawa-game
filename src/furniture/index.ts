import type * as THREE from "three";
import { CELL, me, name, uni } from "../core";
import { drives } from "../roads";
import type { Post } from "../room";
import { world } from "../world";
import { covers } from "./covers";
import { fenced } from "../courts/yards";
import { barrier, panels, run } from "./fences";
import { ALWAYS, grouped, type Part, POOL, type Stand } from "./parts";
import { inMonth, monthsOf, standing } from "./pieces";
import { signalParts, signalStands } from "./signals";
import { type Group, stage } from "./stage";
import { lines, stock } from "./stock";

interface Block { i: number; j: number; posts: (Post & { dream: boolean; live?: () => boolean })[]; pools?: Float32Array; things?: Float32Array }
/** What our own model of the real thing replaces. */
const SHAPED = /^(art|statue|bust|fountain)/;
const MOVED = 5, WIDEST = 1500, DUG: Record<string, number> = { hydrant: 4, stop: 7, shelter: 7 };
const there = ({ city, months }: Pick<Group, "city" | "months">, x: number, y: number): boolean => {
  if (!inMonth(months, world.get().month)) return false;
  if (!city) return true;
  const w = uni.uWave.value, inside = Math.hypot(x - w.x, y - w.y) < w.z - 22;
  return (city === 2) === (w.w > 0.5 ? inside : !inside);
};
const cell = (x: number, y: number) => name(Math.floor(x / CELL), Math.floor(y / CELL));
export const furniture = async (scene: THREE.Scene, blocks: Map<string, Block>, height: (x: number, y: number) => number | null, holds: (x: number, y: number) => boolean = () => false) => {
  const [{ data, shapes }, fences] = await Promise.all([stock(), lines().catch(() => null), drives()]), wall = barrier(), drawn = fences?.names.every((n) => shapes.has(n)) ?? false, { kinds = [], rows = {} } = data, set = stage(scene, shapes), lids = covers(scene, data.covers ?? {}, height), here = new Map<string, { parts: Part[]; stands: Stand[] }>(), up = new Map<Block, Group[]>();
  const at = (key: string) => { const had = here.get(key); if (had) return had; const made = standing(kinds, (rows[key] ?? []).filter(([kind, x, y]) => !(SHAPED.test(kinds[kind].name) && holds(x, y)))), [i, j] = key.split(",").map(Number); here.set(key, made); for (const l of drawn && fences ? fenced(key, fences.rows[key] ?? [], fences.names) : []) { made.parts.push(...panels(l, i, j, fences?.names ?? [])); wall.add(run(l, i, j)); } return made; };
  for (const p of signalParts(data.signals)) at(cell(...(p.foot ?? [p.x, p.y]))).parts.push(p);
  for (const s of signalStands(data.signals)) at(cell(s.x, s.y)).stands.push(s);
  let last = { x: 1e9, y: 1e9, lift: 0, wave: 0, month: 0, night: false }, stale = true, shown = 0;
  const step = (): void => {
    lids.step();
    for (const b of up.keys()) if (blocks.get(name(b.i, b.j)) !== b) { up.delete(b); stale = true; }
    for (const [key, b] of blocks) {
      if (up.has(b)) continue;
      const { parts, stands } = at(key);
      const groups = grouped(parts, (x, y) => height(x, y) ?? 0), lights = groups.filter((g) => g.shape === POOL && g.city !== 2);
      up.set(b, groups);
      b.things = Float32Array.from((rows[key] ?? []).flatMap(([kind, x, y]) => { const what = DUG[kinds[kind].name]; return what ? [x, y, 0, what, 0, 0, 0] : []; }));
      b.pools = Float32Array.from(lights.flatMap((g) => [...g.places]));
      for (const s of stands) b.posts.push({ x: s.x, y: s.y, r: s.r, dream: false, live: () => there(s, s.x, s.y) });
      if (parts.length) stale = true;
    }
    const wave = Math.min(WIDEST, uni.uWave.value.z), { month } = world.get(), night = uni.uNight.value > 0.03;
    if (!stale && wave === last.wave && month === last.month && night === last.night && Math.hypot(me.x - last.x, me.y - last.y, me.lift - last.lift) < MOVED) return;
    last = { x: me.x, y: me.y, lift: me.lift, wave, month, night };
    stale = false;
    shown = set.show([...up.values()].flat(), me.x, me.y, me.lift, night, there);
  };
  const posts = (x: number, y: number, room: number) => (there({ city: 1, months: ALWAYS }, x, y) ? wall.posts(x, y, room) : []);
  const ready = (i: number, j: number): boolean => { const b = blocks.get(name(i, j)); return b !== undefined && up.has(b); };
  const patios = (): { x: number; y: number; face: number; seed: number }[] => [...up.keys()].flatMap((b) => (rows[name(b.i, b.j)] ?? []).filter(([kind, x, y]) => kinds[kind].name.startsWith("patio") && there({ city: kinds[kind].city, months: kinds[kind].months ? monthsOf(kinds[kind].months) : ALWAYS }, x, y)).map(([, x, y, face, seed]) => ({ x, y, face, seed })));
  return { step, posts, ready, patios, list: { kinds, rows }, shown: () => shown, beds: set.beds, lids: lids.mesh };
};
