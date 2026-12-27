import { CELL, me, name } from "../core/core";
import { roofHeight } from "../design/roofs";
import { landing } from "../bridge/landing";
import type { Post } from "../core/room";
import { past } from "../core/past";
import { tall } from "../core/solids";
import { stairAt } from "../stairs";
import { overAt, passes } from "../through";
import { below } from "../through/open";
import { lowAt, rampAt } from "../under";
import type { Block } from "./block";
import { sourced } from "./sourced";
import { flight } from "../draw/reach";

export type Terrain = ReturnType<typeof terrain>;
export interface Put {
  posts: (x: number, y: number, room: number) => Post[];
  gone: (x: number, y: number) => boolean;
  far: (x: number, y: number) => number | null /** The height of still water the blocks know nothing of. */;
  pond: (x: number, y: number) => number | null /** The height of the water in the open country. */;
  sea: (x: number, y: number) => number | null;
  house: (x: number, y: number) => number /** The roof as it is drawn, over the sea, where that is known. */;
  top: (
    x: number,
    y: number,
  ) =>
    | number
    | null /** What stands at a place by the outlines of the houses: nothing, a house, or a model instead of it. */;
  stands: (x: number, y: number) => "house" | "model" | null;
}
/** From here up the exact roofs count: from the street the rough map is enough. */
const HIGH = 1.5;
export const terrain = (blocks: Map<string, Block>, put: Put) => {
  const waits = (x: number, y: number) => !flight.far && sourced(Math.floor(x / CELL), Math.floor(y / CELL)),
    at = (x: number, y: number) => blocks.get(name(Math.floor(x / CELL), Math.floor(y / CELL)));
  /** Stairs, ramps and tunnels of today are no floor in the 1890s: the ground over them is whole then. */
  const sunk = (x: number, y: number): number | null => (past(x, y) ? null : (stairAt(x, y) ?? rampAt(x, y))),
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
      pond = z === null ? null : put.pond(x, y);
    return pond === null ? z : Math.max(z ?? pond, pond);
  };
  /** The height of the water here, or null on dry land: in the blocks, on the skateway and in the open country. */
  const wet = (x: number, y: number): number | null => {
    const t = at(x, y);
    return t?.wet ? t.wet(x, y) : (put.pond(x, y) ?? (waits(x, y) ? null : put.sea(x, y)));
  };
  const cell = (t: Block, x: number, y: number) => Math.floor(y - t.j * CELL) * CELL + Math.floor(x - t.i * CELL);
  const solid = (x: number, y: number): boolean => {
    const t = at(x, y);
    if (!t) return waits(x, y) || put.house(x, y) > 0;
    if (put.gone(x, y) || low(x, y) !== null) return false;
    const k = cell(t, x, y),
      old = t.older;
    if (old && (old.tops[k] > 0 || t.tops[k] > 0)) return old.tops[k] > 0; // other houses, other walls
    return ((t.solid[k >> 3] >> (7 - (k & 7))) & 1) === 1 && !passes(x, y);
  };
  /** How high the house here stands over the ground, asked by somebody who is `up` over it: under an open house there is none. */
  const house = (x: number, y: number, up: number): number => {
    if (put.gone(x, y)) return 0;
    const near = up > HIGH && !me.dream,
      drawn = near ? put.top(x, y) : null,
      floor = drawn === null ? null : height(x, y);
    if (drawn !== null && floor !== null) return Math.max(0, drawn - floor);
    const now = at(x, y),
      older = now?.older,
      k = older ? cell(now, x, y) : 0;
    if (older && older.tops[k] !== now.tops[k]) return older.tops[k]; // the house of today is not there: its roof stopped him in the air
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
  /** The same with the towers of the neon city, which begin over the houses, and the models that no house of the map knows: whoever is under their foot has none over him. */
  const roof = (x: number, y: number, up = me.lift): number => {
    const own = house(x, y, up),
      foot = tall.here(x, y) ? height(x, y) : null;
    if (foot === null) return own;
    const top = tall.top(x, y, foot + up, own > 0) - foot;
    return up > HIGH && own > 0 && put.stands(x, y) === "model" ? Math.max(0, top) : Math.max(own, top);
  };
  const above = (x0: number, y0: number, x1: number, y1: number): number => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4) + 1;
    let most = 0;
    for (let k = 0; k <= n; k += 1) most = Math.max(most, roof(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n));
    return most;
  };
  const near: Block[] = [],
    posts = (x: number, y: number, room: number): Post[] => {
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
            !(old && !p.live && (p.skirt === undefined || old.felled(p.x, p.y)))
          )
            out.push(p); // a tree has a skirt, a column under a house of today has none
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
    coming: (x: number, y: number) => !at(x, y) && waits(x, y),
    height,
    wet,
    low,
    solid,
    track,
    roof,
    above,
    posts,
    clearSpot: (x: number, y: number) => landing(solid, x, y),
  };
};
