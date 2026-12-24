import type * as THREE from "three";
import { CELL, me, name, uni } from "../core";
import { drives } from "../roads";
import type { Post } from "../room";
import { grouped, type Part, signalParts } from "./signals";
import { type Group, stage } from "./stage";
import { stock } from "./stock";

interface Block { i: number; j: number; posts: (Post & { dream: boolean; live?: () => boolean })[] }
const MOVED = 5, WIDEST = 1500;
const stands = (city: Group["city"], x: number, y: number): boolean => {
  if (!city) return true;
  const w = uni.uWave.value, inside = Math.hypot(x - w.x, y - w.y) < w.z - 22;
  return (city === 2) === (w.w > 0.5 ? inside : !inside);
};
export const furniture = async (scene: THREE.Scene, blocks: Map<string, Block>, height: (x: number, y: number) => number | null) => {
  const [{ data, shapes }] = await Promise.all([stock(), drives()]), set = stage(scene, shapes), here = new Map<string, Part[]>(), up = new Map<Block, Group[]>();
  for (const p of signalParts(data.signals)) { const [x, y] = p.foot ?? [p.x, p.y], key = name(Math.floor(x / CELL), Math.floor(y / CELL)); here.set(key, [...(here.get(key) ?? []), p]); }
  let last = { x: 1e9, y: 1e9, lift: 0, wave: 0 }, stale = true, shown = 0;
  const step = (): void => {
    for (const b of up.keys()) if (blocks.get(name(b.i, b.j)) !== b) { up.delete(b); stale = true; }
    for (const [key, b] of blocks) {
      if (up.has(b)) continue;
      const parts = here.get(key) ?? [];
      up.set(b, grouped(parts, (x, y) => height(x, y) ?? 0));
      for (const p of parts) if (p.r) b.posts.push({ x: p.x, y: p.y, r: p.r, dream: false, live: () => stands(p.city, p.x, p.y) });
      if (parts.length) stale = true;
    }
    const wave = Math.min(WIDEST, uni.uWave.value.z);
    if (!stale && wave === last.wave && Math.hypot(me.x - last.x, me.y - last.y, me.lift - last.lift) < MOVED) return;
    last = { x: me.x, y: me.y, lift: me.lift, wave };
    stale = false;
    shown = set.show([...up.values()].flat(), me.x, me.y, me.lift, stands);
  };
  return { step, shown: () => shown, beds: set.beds };
};
