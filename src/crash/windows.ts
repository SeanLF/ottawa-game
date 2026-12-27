import type * as THREE from "three";
import { alarm } from "../traffic/alarm";
import { wallMaterial } from "../buildings/buildings";
import type { Block } from "../city/block";
import { CELL, me, name, uni } from "../core/core";
import type { Triple } from "../furniture/aimed.ts";
import { sounds } from "../games/sounds";
import { happen } from "../core/happens";
import { rings, tells } from "../harm/ringing.ts";
import type { houses } from "../houses";
import { away } from "../houses/outline.ts";
import { SIZE } from "../houses/pack.ts";
import { hushed } from "../neon/quiet";
import { past } from "../core/past";
import { recorded } from "../sound/recorded";
import type { Spill } from "./bits.ts";
import { fronts } from "./front";
import { type Broken, broken, isSame, packed, type Pane, plainPane, through } from "./panes.ts";
import { mended, sacred, windows as rule } from "./rule.ts";

interface Site {
  blocks: () => ReadonlyMap<string, Block>;
  homes: () => ReturnType<typeof houses>["up"];
  level: (x: number, y: number) => number | null;
  spills: (s: Spill) => void /** The shops whose rooms are in the picture now. */;
  fronts: () => readonly Front[];
  scene: THREE.Scene;
}
interface Seen {
  pane: Pane;
  u: number;
  v: number;
  far?: number;
}
/** The glass before one shop: all of it with the door, and each pane. */
export interface Front {
  whole: Pane;
  panes: readonly Pane[];
}
const NEAR = 2,
  DEEP = 0.9,
  EDGE = 0.03,
  OFF = 0.3,
  ROUND = [-1, 0, 1],
  DREAMT = 4,
  LATER = 8,
  BELLS = [2960, 3520] as const,
  FAR = 70;
const about = ({ x, y }: { x: number; y: number }): { left: number; far: number } => ({
  left: Math.sin(Math.atan2(y - me.y, x - me.x) - me.look),
  far: Math.hypot(x - me.x, y - me.y),
});
const seenOn = (pane: Pane, at: Triple, way: Triple, near: number): (Seen & { far: number }) | null => {
  const p = through(pane, at, way);
  return p && Math.abs(p.far) <= near && Math.abs(p.u) <= pane.wide + EDGE && Math.abs(p.v) <= pane.high + EDGE
    ? { pane, u: p.u, v: p.v, far: Math.abs(p.far) }
    : null;
};
/** The windows of the city: where one is, which are broken, and what is heard of it. */
export const panes = (site: Site) => {
  const all: Broken[] = [],
    bells: { x: number; y: number; since: number }[] = [],
    own = sounds(),
    { say, wants } = recorded(own);
  const teeth = fronts(site.scene);
  let was = 0;
  const shows = (): void => {
    const walls = all.filter((p) => !p.front);
    teeth.shows(all.filter((p) => p.front));
    walls.forEach((p, k) => {
      const n = packed(p);
      for (let q = 0; q < 3; q += 1) uni.uHoles.value[k * 3 + q].fromArray(n, q * 4);
    });
    uni.uBroken.value = walls.length;
  };
  /** The farthest one of its sort is whole again when there are too many. */
  const keeps = (p: Broken): void => {
    const same = all.filter((b) => b.front === p.front);
    if (same.length >= rule.most)
      all.splice(all.indexOf(same.reduce((far, b) => (about(b).far > about(far).far ? b : far))), 1);
    all.push(p);
  };
  /** The glass of a shop whose room one sees: it hides what its house has there. Through its door there is nothing to break. */
  const before = (at: Triple, way: Triple): Seen | "open" | null => {
    for (const { whole, panes: all } of site.fronts()) {
      if (
        Math.abs(whole.x - at[0]) + Math.abs(whole.y - at[1]) > whole.wide * 1.5 + NEAR ||
        !seenOn(whole, at, way, DEEP)
      )
        continue;
      for (const p of all) {
        const got = seenOn(p, at, way, DEEP);
        if (got) return got;
      }
      return "open";
    }
    return null;
  };
  /** Glass that src/houses has cut. */
  const cut = (at: Triple, way: Triple): Seen | null => {
    let best: Seen | null = null,
      near = DEEP;
    for (const { over, now } of site.homes().values()) {
      if (!now || away(over, at[0], at[1]) > OFF) continue;
      for (const { userData } of now.children) {
        const all = userData.panes as Float32Array | undefined;
        for (let k = 0; all && k < all.length; k += SIZE) {
          if (
            Math.abs(all[k] - at[0]) + Math.abs(all[k + 1] - at[1]) > all[k + 5] * 1.5 + NEAR ||
            Math.abs(all[k + 2] - at[2]) > all[k + 6] + NEAR
          )
            continue;
          const got = seenOn(
            {
              x: all[k],
              y: all[k + 1],
              z: all[k + 2],
              ax: all[k + 3],
              ay: all[k + 4],
              wide: all[k + 5],
              high: all[k + 6],
            },
            at,
            way,
            near,
          );
          if (got) {
            near = got.far;
            best = got;
          }
        }
      }
    }
    return best;
  };
  /** Glass that only the shader of the plain walls draws. */
  const plain = (at: Triple): Seen | null => {
    const i = Math.floor(at[0] / CELL),
      j = Math.floor(at[1] / CELL),
      blocks = site.blocks();
    for (const a of ROUND)
      for (const b of ROUND)
        for (const m of (blocks.get(name(i + a, j + b))?.group.children ?? []) as THREE.Mesh[]) {
          if (m.material !== wallMaterial) continue;
          const [p, how, who, foot, n] = ["position", "how", "who", "foot", "normal"].map(
            (k) => m.geometry.getAttribute(k).array,
          );
          for (let k = 0; k * 3 < p.length; k += 4) {
            const nx = n[k * 3],
              nz = n[k * 3 + 2],
              dx = at[0] - p[k * 3],
              dz = -at[1] - p[k * 3 + 2];
            if (Math.abs(dx * nx + dz * nz) > OFF) continue;
            const u = how[k * 4] + dx * nz - dz * nx,
              v = at[2] - p[k * 3 + 1],
              kind = who[k * 4 + 1],
              since = kind >= LATER ? kind - LATER : kind;
            if (
              u < how[k * 4] ||
              u > how[k * 4 + 4] ||
              v < how[k * 4 + 3] ||
              v > how[k * 4 + 11] ||
              since >= DREAMT ||
              (kind >= LATER && past())
            )
              continue;
            const hole = plainPane(
              {
                long: how[k * 4 + 1],
                top: how[k * 4 + 2],
                foot: foot[k * 2],
                part: Math.floor(foot[k * 2 + 1] + 0.005),
                seed: who[k * 4],
                kind: Math.round((since % 1) * 10),
              },
              u,
              v,
            );
            if (!hole) continue;
            const mu = (hole.from + hole.to) / 2 - u,
              mv = (hole.low + hole.high) / 2 - v;
            return {
              pane: {
                x: at[0] + nz * mu,
                y: at[1] + nx * mu,
                z: at[2] + mv,
                ax: nz,
                ay: nx,
                wide: (hole.to - hole.from) / 2,
                high: (hole.high - hole.low) / 2,
              },
              u: -mu,
              v: -mv,
            };
          }
        }
    return null;
  };
  const guarded = ({ x, y }: Pane): boolean => {
    const b = site.blocks().get(name(Math.floor(x / CELL), Math.floor(y / CELL)));
    return (
      !past() &&
      (b?.signs ?? []).some(
        ([ax, ay, bx, by, , , , sort]) =>
          rule.rings.some((r) => sort.toLowerCase().includes(r)) &&
          Math.hypot((ax + bx) / 2 - x, (ay + by) / 2 - y) < Math.hypot(bx - ax, by - ay) / 2 + 3,
      )
    );
  };
  const spared = (x: number, y: number): boolean =>
    me.dream > 0 || Math.hypot(x - sacred.x, y - sacred.y) < sacred.far || hushed(x, y, rule.quiet);
  return {
    all,
    shards: teeth.mesh,
    wants: (): void => {
      wants("glass", "crash");
    },
    /** Something of `much` kilojoules meets a wall at a place, on its way `way`. `glass`: a window broke or cracked there; `open`: there is only a hole, and it goes in. Null on the wall itself. */
    meets: (at: Triple, way: Triple, much: number): "glass" | "open" | null => {
      const shop = before(at, way),
        wall = shop === "open" ? null : (cut(at, way) ?? plain(at)),
        seen = shop ?? wall,
        t = uni.uT.value;
      if (seen === "open") return "open";
      if (!seen) return null;
      const front = shop ? { front: true } : {},
        { pane, u, v } = seen,
        had = all.find((b) => b.front === front.front && isSame(b, pane));
      if (had?.open) return "open";
      if (much <= 0 || spared(pane.x, pane.y)) return "glass";
      const now = { ...broken(had, pane, { u, v }, much, t), ...front };
      if (had) all.splice(all.indexOf(had), 1);
      else {
        happen("broke", "window", much);
        if (guarded(pane) && !bells.some((b) => Math.hypot(b.x - pane.x, b.y - pane.y) < 12 && rings(b.since, t)))
          bells.push({ x: pane.x, y: pane.y, since: t });
      }
      keeps(now);
      /** From farther off the room is not drawn, and one sees the glass of the house there. */
      if (shop && now.open && wall && !all.some((b) => !b.front && isSame(b, wall.pane)))
        keeps(broken(undefined, wall.pane, wall, rule.falls, t));
      if (now.open) {
        const out: [number, number] = [pane.ay, -pane.ax],
          floor = site.level(pane.x + out[0] * 0.5, pane.y + out[1] * 0.5) ?? pane.z - pane.high,
          area = pane.wide * pane.high * 4;
        site.spills({
          of: "glass",
          ...pane,
          out,
          push: 0.9 + much * 0.15,
          floor,
          t,
          many: Math.round(Math.min(rule.shards * 2, rule.shards * (0.4 + area / 4))),
          size: 0.34,
        });
        say("glass", about(pane), { much: 1.4 });
        say("glass", about(pane), { after: 0.09, much: 1, rate: 0.82 });
        if (area > 3) say("crash", about(pane), { after: 0.05, much: 0.4, rate: 1.5 });
        alarm.raise({ kind: "glass", x: pane.x, y: pane.y, by: "player", t });
      }
      shows();
      return "glass";
    },
    step: (): void => {
      const t = uni.uT.value,
        had = all.length;
      for (let k = all.length - 1; k >= 0; k -= 1)
        if (mended(t - all[k].t, all[k].x - me.x, all[k].y - me.y, me.look) || t < all[k].t || me.dream > 0)
          all.splice(k, 1);
      if (all.length !== had) shows();
      for (let k = bells.length - 1; k >= 0; k -= 1) {
        const b = bells[k],
          way = about(b);
        if (!rings(b.since, t)) {
          bells.splice(k, 1);
          continue;
        }
        if (tells(b.since, was, t) && way.far < FAR * 3)
          own.play((c) => {
            for (const [n, hz] of BELLS.entries())
              own.tone(c, 0.11, 0.42, hz, hz, "square", { ...way, reach: FAR }, n * 0.46);
          });
      }
      was = t;
    },
  };
};
