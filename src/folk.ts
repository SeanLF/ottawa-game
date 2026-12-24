import type * as THREE from "three";
import { company } from "./bodies";
import { lots, me } from "./core";
import { dry, type Shore } from "./people/afoot";
import { aside as dodge, type Rush } from "./rides/aside";
import { drives, roadway, walks } from "./roads";
import { flow, layers } from "./world";

interface Way { kind: number; ends: [number, number]; at: Float32Array; far: Float32Array; long: number; crowd: number; open?: boolean }
interface Person { kind: number; x: number; y: number; z: number; face: number; size: number; pace: number; way: number; forth: boolean; s: number; side: number; act: number[]; own: number }
interface World extends Shore { height: (x: number, y: number) => number | null; solid: (x: number, y: number) => unknown; track?: (x: number, y: number, room: number) => boolean; posts?: (x: number, y: number) => Iterable<{ x: number; y: number; r: number; moving?: boolean }>; rush?: () => Rush | null }
const REACH = 150, GRID = 64, KERB = 2.2;
export const folk = async (scene: THREE.Scene, world: World, own?: number[][], dense = 1) => {
  const [draw, raw] = await Promise.all([company(scene), own ?? walks()]), road = own ? null : roadway((await drives()).ways);
  const ways: Way[] = [], meets = new Map<number, number[]>(), near = new Map<string, Set<number>>(), chance = lots(Math.floor(Math.random() * 1e9) + 7);
  for (const [kind, a, b, busy, ...xy] of raw) {
    const n = xy.length / 2, far = new Float32Array(n), me2 = ways.length;
    for (let k = 1; k < n; k += 1) far[k] = far[k - 1] + Math.hypot(xy[k * 2] - xy[k * 2 - 2], xy[k * 2 + 1] - xy[k * 2 - 1]);
    for (const e of [a, b]) meets.set(e, [...(meets.get(e) ?? []), me2]);
    for (let s = 0; s <= far[n - 1] + 12; s += 24) { const k = Math.min(n - 1, far.findIndex((f) => f >= s) < 0 ? n - 1 : far.findIndex((f) => f >= s)), cell = `${Math.floor(xy[k * 2] / GRID)},${Math.floor(xy[k * 2 + 1] / GRID)}`; near.set(cell, (near.get(cell) ?? new Set()).add(me2)); }
    ways.push({ kind, ends: [a, b], at: new Float32Array(xy), far, long: far[n - 1], crowd: Math.min(7, 0.25 + busy * 0.16) * dense });
  }
  const spot = (w: Way, s: number): [x: number, y: number, dx: number, dy: number] => {
    let k = 1;
    while (k < w.far.length - 1 && w.far[k] < s) k += 1;
    const ax = w.at[k * 2 - 2], ay = w.at[k * 2 - 1], l = w.far[k] - w.far[k - 1] || 1, dx = (w.at[k * 2] - ax) / l, dy = (w.at[k * 2 + 1] - ay) / l, t = Math.max(0, Math.min(l, s - w.far[k - 1]));
    return [ax + dx * t, ay + dy * t, dx, dy];
  };
  const clear = (w: Way) => {
    if (w.kind === 3 && !me.dream) return false;
    if (w.open !== undefined) return w.open;
    let bad = 0, n = 0;
    for (let s = 0; s <= w.long; s += 2) { const [x, y] = spot(w, s); if (world.height(x, y) === null) return false; if (!dry(world, x, y)) return (w.open = false); n += 1; if (world.solid(x, y)) bad += 1; }
    return (w.open = bad / n < 0.15);
  };
  const { list } = draw;
  const people: Person[] = [], act = (kind: number, name: string, pace = 0): number[] => { const [first, count, fps, speed] = list[kind].acts[name]; return [first, count, speed ? fps * pace / speed : fps * (0.9 + chance() * 0.2), chance() * count]; };
  let most = 1, total = 0, looked = [1e9, 1e9];
  const count = () => {
    if (Math.hypot(looked[0] - me.x, looked[1] - me.y) < 25) return;
    looked = [me.x, me.y];
    const here = new Set<number>(), g = Math.ceil(REACH / GRID), i = Math.floor(me.x / GRID), j = Math.floor(me.y / GRID);
    for (let a = i - g; a <= i + g; a += 1) for (let b = j - g; b <= j + g; b += 1) for (const k of near.get(`${a},${b}`) ?? []) here.add(k);
    most = 0.5;
    total = 0;
    for (const k of here) { const w = ways[k]; if (w.kind === 2 || (w.kind === 3 && !me.dream)) continue; most = Math.max(most, w.crowd); total += Math.min(w.long, REACH) * w.crowd / 100; }
  };
  const find = (close: boolean): Way | null => {
    for (let k = 0; k < 24; k += 1) {
      const a = chance() * Math.PI * 2, r = close ? 6 + chance() * REACH * 0.9 : REACH * (0.6 + chance() * 0.38), here = near.get(`${Math.floor((me.x + Math.cos(a) * r) / GRID)},${Math.floor((me.y + Math.sin(a) * r) / GRID)}`);
      if (!here?.size) continue;
      const w = ways[[...here][Math.floor(chance() * here.size)]];
      if (w.long > 1 && w.kind !== 2 && chance() < w.crowd / most && clear(w)) return w;
    }
    return null;
  };
  const aside = (w: Way, s: number, forth: boolean, wide: number): number => {
    let side = 0;
    for (let tries = 0; tries < 6; tries += 1) {
      side = (tries < 3 ? 0.15 + chance() * 0.85 : -0.15 - chance() * 0.85) * wide;
      const sign = forth ? 1 : -1, ok = [0, 6, 14].every((d) => { const [x, y, dx, dy] = spot(w, forth ? s + d : w.long - s - d); const ex = x + dy * sign * side, ey = y - dx * sign * side; return !world.track?.(ex, ey, 0.25) && dry(world, ex, ey); });
      if (ok) break;
    }
    return side;
  };
  const arrive = (close: boolean) => {
    const w = find(close), kind = Math.floor(chance() * list.length);
    if (!w) return;
    const s = chance() * w.long, [x, y, dx, dy] = spot(w, s), z = world.deck(x, y) ?? world.height(x, y), far = Math.hypot(x - me.x, y - me.y);
    if (z === null || far > REACH || far < 5 || world.solid(x, y)) return;
    const size = 0.94 + chance() * 0.1, way = ways.indexOf(w), wide = w.kind === 3 ? 3.2 : w.kind === 1 ? 2 : 0.55;
    if (chance() < (me.dream ? 0.34 : 0.16) && w.long > 5) {
      const many = 1 + Math.floor(chance() * 2.6), off = (chance() < 0.5 ? -1 : 1) * (wide + 0.5), cx = x - dy * off, cy = y + dx * off, turn = chance() * 6.28;
      if (world.track?.(cx, cy, 1.1) || (!me.dream && road?.(cx, cy, KERB))) return;
      for (let k = 0; k < many; k += 1) {
        const a = turn + k * 6.28 / many, r = many === 1 ? 0 : 0.42 + many * 0.09, px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r, other = (kind + k * 7) % list.length;
        if (!world.solid(px, py) && dry(world, px, py)) people.push({ kind: other, x: px, y: py, z: world.deck(px, py) ?? world.height(px, py) ?? z, face: a + Math.PI + (chance() - 0.5) * 0.3, size, pace: 0, way, forth: true, s, side: -Math.sign(off) * wide, act: act(other, many === 1 ? (chance() < 0.6 ? "phone" : "stand") : k === 0 ? "talk" : "hear"), own: Math.floor(chance() * 4096) });
      }
      return;
    }
    const pace = (0.95 + chance() * 0.5) * size, forth = chance() < 0.5, one: Person = { kind, x, y, z, face: Math.atan2(dy, dx) + (forth ? 0 : Math.PI), size, pace, way, forth, s: forth ? s : w.long - s, side: aside(w, forth ? s : w.long - s, forth, wide), act: act(kind, "walk", pace / size), own: Math.floor(chance() * 4096) };
    people.push(one);
    if (chance() < 0.3) { const mate = (kind + 5) % list.length; people.push({ ...one, own: one.own + 1, kind: mate, side: one.side + (one.side > 0 ? -0.75 : 0.75), act: act(mate, "walk", pace / size) }); }
  };
  const next = (p: Person) => {
    const w = ways[p.way], end = w.ends[p.forth ? 1 : 0], [, , dx, dy] = spot(w, p.forth ? w.long : 0), sign = p.forth ? 1 : -1;
    let best = -9, to = p.way, forth = !p.forth;
    for (const k of meets.get(end) ?? []) {
      const o = ways[k];
      if (k === p.way || o.kind === 2 || !clear(o)) continue;
      const out = o.ends[0] === end, [, , ex, ey] = spot(o, out ? 0 : o.long), straight = (ex * dx + ey * dy) * sign * (out ? 1 : -1), worth = straight + chance() * 1.7;
      if (worth > best) { best = worth; to = k; forth = out; }
    }
    p.s = Math.max(0, p.s - w.long);
    p.way = to;
    p.forth = forth;
    p.side = aside(ways[to], p.s, forth, ways[to].kind === 3 ? 3.2 : ways[to].kind === 1 ? 2 : 0.55);
  };
  let filled = 0, dream = me.dream;
  const step = (dt: number) => {
    count();
    if (dream !== me.dream) { dream = me.dream; filled = 0; looked = [1e9, 1e9]; }
    const want = me.lift > 90 || !layers().people ? 0 : Math.round(Math.min(me.dream ? 210 : 130, total * (me.dream ? 1.8 : 1)) * flow("people"));
    for (let k = people.length - 1; k >= 0; k -= 1) { const p = people[k], far = Math.hypot(p.x - me.x, p.y - me.y); if (far > REACH * 1.12 || (people.length > want * 1.15 && (far > 45 || !want)) || (!me.dream && ways[p.way].kind === 3)) people.splice(k, 1); }
    for (let k = 0; k < 6 && people.length < want; k += 1) arrive(filled < want * 1.5);
    if (filled < want * 1.5) filled += 6;
    draw.begin();
    const rush = world.rush?.() ?? null;
    for (const p of people) {
      const flee = rush && dodge(p.x, p.y, rush);
      if (flee && !p.pace) { p.pace = 1.15 * p.size; p.act = act(p.kind, "walk", 1.15); }
      if (!p.pace && !world.track?.(p.x, p.y, 0)) for (const q of world.posts?.(p.x, p.y) ?? []) if (q.moving && Math.hypot(q.x - p.x, q.y - p.y) < q.r + 1.1) { p.pace = 1.15 * p.size; p.act = act(p.kind, "walk", 1.15); break; }
      if (p.pace) {
        let w = ways[p.way], gx = 0, gy = 0;
        for (let tries = 0; tries < 12; tries += 1) {
          const [x, y, dx, dy] = spot(w, p.forth ? p.s : w.long - p.s), sign = p.forth ? 1 : -1;
          gx = x + dy * sign * p.side - p.x;
          gy = y - dx * sign * p.side - p.y;
          if (gx * gx + gy * gy > 1.1) break;
          p.s += 0.35;
          if (p.s > w.long) { next(p); w = ways[p.way]; }
        }
        const far = Math.hypot(gx, gy) || 1;
        gx /= far;
        gy /= far;
        const push = (x: number, y: number, room: number, force: number) => { const a = p.x - x, b = p.y - y, d = Math.hypot(a, b); if (d > 0.01 && d < room) { const f = (room - d) / room * force; gx += (a / d) * f - (b / d) * f * 0.5; gy += (b / d) * f + (a / d) * f * 0.5; } };
        if (me.lift < 3) push(me.x, me.y, 1.7, 2.4);
        if (flee) { gx += flee[0]; gy += flee[1]; }
        for (const q of world.posts?.(p.x, p.y) ?? []) push(q.x, q.y, q.r + 0.75, 2.6);
        for (const o of people) if (o !== p && Math.abs(o.x - p.x) < 0.9 && Math.abs(o.y - p.y) < 0.9) push(o.x, o.y, o.pace ? 0.65 : 0.9, 1.3);
        const goal = Math.atan2(gy, gx), left = Math.atan2(Math.sin(goal - p.face), Math.cos(goal - p.face));
        p.face += Math.max(-2.8 * dt, Math.min(2.8 * dt, left));
        const go = p.pace * dt * (flee ? 1.7 : 1) * (Math.abs(left) > 1.2 ? 0.35 : 1);
        const nx = p.x + Math.cos(p.face) * go, ny = p.y + Math.sin(p.face) * go;
        if (dry(world, nx, ny)) { p.x = nx; p.y = ny; } else p.side *= 0.5;
        const ground = world.height(p.x, p.y), deck = world.deck(p.x, p.y), z = deck !== null && (ground === null || p.z > deck - 2.4) ? deck : ground;
        if (z !== null) p.z += (z - p.z) * Math.min(1, dt * 10);
      }
      draw.put(p.kind, p.x, p.y, p.z, p.face, p.size, p.act, p.own);
    }
  };
  return { step, people };
};
