import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { CELL, me, name } from "../../../base/core/runtime-globals.ts";
import { tall } from "../../../base/core/solid-registry.ts";
import { roofHeight } from "../../../base/design/roof-meshes.ts";
import { flight } from "../../../base/drawing/view-distance.ts";
import { openAt } from "../../buildings/building-models/landmark-years.ts";
import { overAt, passes } from "../../buildings/passages/index.ts";
import { below } from "../../buildings/passages/passage-openings.ts";
import { rootOf } from "../../nature/plants/trunks.ts";
import { landing } from "../bridges/ramp-landings.ts";
import { liftOf } from "../paving/lift-plates.ts";
import { stairAt } from "../stairs/index.ts";
import { terraceAt } from "../terraces/index.ts";
import { lowAt, rampAt } from "../underground/index.ts";
import type { Block } from "./block.ts";
import { sourced } from "./data-coverage.ts";

export type Terrain = ReturnType<typeof terrain>;
export interface Put {
  posts: (x: number, y: number, room: number) => Topped<Post>[];
  gone: (x: number, y: number) => boolean;
  far: (x: number, y: number) => number | null;
  pond: (x: number, y: number) => number | null;
  sea: (x: number, y: number) => number | null;
  house: (x: number, y: number) => number;
  top: (x: number, y: number) => number | null;
  stands: (x: number, y: number) => "house" | "model" | null;
}
const HIGH = 1.5;
export const terrain = (blocks: Map<string, Block>, put: Put) => {
  const waits = (x: number, y: number) => !flight.far && sourced(Math.floor(x / CELL), Math.floor(y / CELL)),
    at = (x: number, y: number) => blocks.get(name(Math.floor(x / CELL), Math.floor(y / CELL)));
  const sunk = (x: number, y: number): number | null =>
      terraceAt(x, y) ?? (past(x, y) ? null : (stairAt(x, y) ?? rampAt(x, y))),
    low = (x: number, y: number): number | null => (past(x, y) ? null : lowAt(x, y));
  const ground = (x: number, y: number): number | null => {
    const t = at(x, y),
      step = sunk(x, y);
    if (step !== null) return step;
    if (!t) return waits(x, y) ? null : put.far(x, y);
    const u = (x - t.i * CELL) / 2,
      v = (y - t.j * CELL) / 2,
      a = Math.min(t.n - 2, Math.floor(u)),
      b = Math.min(t.n - 2, Math.floor(v)),
      p = u - a,
      q = v - b,
      { ground: G, levels } = t.older ?? t,
      o = b * t.n + a;
    if (levels) {
      const z = levels[Math.round(v) * t.n + Math.round(u)];
      if (!Number.isNaN(z)) return z;
    }
    return (G[o] * (1 - p) + G[o + 1] * p) * (1 - q) + (G[o + t.n] * (1 - p) + G[o + t.n + 1] * p) * q;
  };
  const height = (x: number, y: number): number | null => {
    const z = ground(x, y),
      block = at(x, y),
      lifted = z === null ? null : z + (block ? liftOf(block, x, y) : 0),
      pond = lifted === null ? null : put.pond(x, y);
    return pond === null ? lifted : Math.max(lifted ?? pond, pond);
  };
  const wet = (x: number, y: number): number | null => {
    const t = at(x, y);
    return t?.wet ? t.wet(x, y) : (put.pond(x, y) ?? (waits(x, y) ? null : put.sea(x, y)));
  };
  const waterKind: NonNullable<Block["waterKind"]> = (x, y) => {
    const block = at(x, y);
    return (block?.older ?? block)?.waterKind?.(x, y) ?? (put.pond(x, y) !== null ? "canal" : null);
  };
  const cell = (t: Block, x: number, y: number) => Math.floor(y - t.j * CELL) * CELL + Math.floor(x - t.i * CELL);
  const gone = (x: number, y: number): boolean => openAt(x, y) || put.gone(x, y),
    solid = (x: number, y: number): boolean => {
      const t = at(x, y);
      if (!t) return waits(x, y) || put.house(x, y) > 0;
      if (gone(x, y) || low(x, y) !== null) return false;
      const k = cell(t, x, y),
        old = t.older;
      if (old && (old.tops[k] > 0 || t.tops[k] > 0)) return old.tops[k] > 0;
      return ((t.solid[k >> 3] >> (7 - (k & 7))) & 1) === 1 && !passes(x, y);
    };
  const house = (x: number, y: number, up: number): number => {
    if (gone(x, y)) return 0;
    const near = up > HIGH && !me.dream,
      drawn = near ? put.top(x, y) : null,
      floor = drawn === null ? null : height(x, y);
    if (drawn !== null && floor !== null) return Math.max(0, drawn - floor);
    const now = at(x, y),
      older = now?.older,
      k = older ? cell(now, x, y) : 0;
    if (older && older.tops[k] !== now.tops[k]) return older.tops[k];
    const lid = past(x, y) ? null : overAt(x, y);
    if (lid !== null && below(lid, height(x, y), up)) return 0;
    const z = roofHeight(x, y),
      ground = z === null ? null : height(x, y);
    if (z !== null && ground !== null) {
      const high = Math.max(0, z - ground);
      if (older && high > older.tops[k] + 3) return older.tops[k];
      return lid !== null || solid(x, y) || high < me.lift + 1 ? high : 0;
    }
    const h = now ? (older ?? now).tops[cell(now, x, y)] : waits(x, y) ? 0 : put.house(x, y);
    if (near && h > 0 && now && put.stands(x, y) === null) return 0;
    return me.dream && h > 13.2 ? 13.2 + (h - 13.2) * 0.2 + 1 : h;
  };
  const roof = (x: number, y: number, up = me.lift): number => {
    const own = house(x, y, up),
      foot = tall.here(x, y) ? height(x, y) : null;
    if (foot === null) return own;
    const top = tall.top(x, y, foot + up, own > 0) - foot;
    return up > HIGH && own > 0 && put.stands(x, y) === "model" && tall.building(x, y)
      ? Math.max(0, top)
      : Math.max(own, top);
  };
  const above = (x0: number, y0: number, x1: number, y1: number): number => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4) + 1;
    let most = 0;
    for (let k = 0; k <= n; k += 1) most = Math.max(most, roof(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n));
    return most;
  };
  const near: Block[] = [],
    posts = (x: number, y: number, room: number): Topped<Post>[] => {
      const out = put.posts(x, y, room);
      near.length = 0;
      for (let k = 0; k < 4; k += 1) {
        const t = at(x + (k % 2 ? room : -room), y + (k > 1 ? room : -room));
        if (!t || near.includes(t)) continue;
        near.push(t);
        const old = t.older;
        for (const p of t.posts)
          if (
            Math.abs(p.x - x) < room &&
            Math.abs(p.y - y) < room &&
            (p.live?.() ?? (!p.dream || me.dream)) &&
            !(old && !p.live && (p.row === undefined || old.felled(...rootOf(t.grove, p.row))))
          )
            out.push(p);
        if (old) {
          for (const p of old.posts)
            if (Math.abs(p.x - x) < room && Math.abs(p.y - y) < room && (p.live?.() ?? true)) out.push(p);
          out.push(...old.fenced(x, y, room));
        }
      }
      return out;
    };
  const track = (x: number, y: number, room: number): boolean => {
    const rows = at(x, y)?.tracks;
    if (rows)
      for (let k = 0; k < rows.length; k += 10) {
        const ex = rows[k + 2] - rows[k],
          ey = rows[k + 3] - rows[k + 1],
          px = x - rows[k],
          py = y - rows[k + 1],
          t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey || 1)));
        if (Math.hypot(px - ex * t, py - ey * t) < rows[k + 4] / 2 + room) return true;
      }
    return false;
  };
  return {
    at,
    settled: (x: number, y: number) => Boolean(at(x, y)) || !sourced(Math.floor(x / CELL), Math.floor(y / CELL)),
    coming: (x: number, y: number) => !at(x, y) && waits(x, y),
    height,
    wet,
    waterKind,
    low,
    solid,
    track,
    roof,
    above,
    posts,
    clearSpot: (x: number, y: number) => landing(solid, x, y),
  };
};
