import type * as THREE from "three";
import { openIce } from "../../../base/contracts/surfaces.ts";
import type { Motion } from "../../../base/contracts/vehicle-motion.ts";
import { wrap } from "../../../base/core/angle-wrap.ts";
import { input } from "../../../base/core/controls.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { day } from "../../street/daily-schedule/index.ts";
import { boxOf, kept } from "../rinks/ice-sheets.ts";
import { track } from "./course-geometry.ts";
import { stands } from "./race-dates.ts";
import { type Racer, racer, skates } from "./racing-physics.ts";
import { chute, type Lane } from "./track-lane.ts";

const REACH = 620,
  GONE = 720,
  LOOK = 0.5,
  KEEP = 0.4,
  OVER = 4,
  UNDER = 0.9,
  EASY = 4,
  LOST = 0.6;
const { plan } = track,
  open = (s: number, d: number): boolean =>
    plan.open.some(([from, to, on]) => s >= from && s <= to && Math.sign(d) === on);
const hold = (x: number, y: number): [number, number] => {
  const p = track.near(x, y, 2);
  if (!p || open(p.s, p.d) || p.s <= -plan.stairs.long + 0.3) return [x, y];
  const s = Math.min(track.long - KEEP, p.s),
    most = (s < 0 ? plan.stairs.half : track.at(s).half) - KEEP;
  return Math.abs(p.d) <= most && s === p.s
    ? [x, y]
    : ([...track.spot(s, Math.max(-most, Math.min(most, p.d)))] as [number, number]);
};
const lane: Lane = {
  hold,
  floor: (x, y) => {
    const p = track.near(x, y, 2);
    return p ? track.top(p.s, p.d) : 0;
  },
};
const within = (x: number, y: number, z: number): Lane | null => {
  const p = track.near(x, y, 0);
  if (!p) return null;
  const top = track.top(p.s, p.d);
  return z === Infinity || (z > top - UNDER && z < top + OVER) ? lane : null;
};
let his: Racer | null = null,
  sprang = false;
const carries = (
  m: Motion,
  at: { x: number; y: number },
  wish: { ahead: number; side: number; go: number; brake: number },
  z: number,
  dt: number,
): number | null => {
  const p = within(at.x, at.y, z) ? track.near(at.x, at.y, 0) : null,
    pushed = input.pushed("jump"),
    hop = pushed && !sprang;
  sprang = pushed;
  if (!p || p.s < plan.gate - 0.5) {
    his = null;
    return null;
  }
  const { way } = track.at(p.s),
    speed = Math.hypot(m.vx, m.vy),
    off = wrap(m.face - way);
  if (!his || Math.hypot(his.s - p.s, his.d - p.d) > LOST) {
    if (Math.abs(off) > Math.PI / 2) {
      his = null;
      return null;
    }
    his = {
      ...racer(p.s, p.d, Math.max(0, m.vx * Math.cos(way) + m.vy * Math.sin(way))),
      w: m.vy * Math.cos(way) - m.vx * Math.sin(way),
      high: Math.max(0, z - track.top(p.s, p.d)),
    };
  }
  if (p.s > plan.finish + 6 && speed < EASY) {
    his = null;
    return null;
  }
  const low = input.pushed("crouch") || input.pushed("close"),
    { now } = skates(
      track,
      his,
      { go: wish.go, brake: low ? Math.max(0, -wish.ahead) : wish.brake, side: wish.side, low, hop },
      dt,
    ),
    [x, y] = track.spot(now.s, now.d),
    next = track.at(now.s),
    heads = next.way + Math.atan2(now.w, Math.max(4, now.v)) * 0.8;
  his = now;
  m.vx = (x - at.x) / dt;
  m.vy = (y - at.y) / dt;
  m.face = wrap(m.face + wrap(heads - m.face) * (1 - Math.exp(-10 * dt)));
  m.beat = now.beat;
  m.stop += ((wish.brake > 0.4 && !low && now.v > 1 ? 1 : 0) - m.stop) * (1 - Math.exp(-10 * dt));
  m.lean +=
    (Math.max(-0.5, Math.min(0.5, wish.side * 0.24 - now.v * now.v * next.bend * 0.03)) - m.lean) *
    (1 - Math.exp(-7 * dt));
  return now.high;
};
export const icecross = async (scene: THREE.Scene) => {
  let up: THREE.Mesh[] = [],
    next: Iterator<THREE.Mesh> | null = null,
    asked = false,
    waited = LOOK;
  const far = (): number => Math.min(...plan.line.map(([x, y]) => Math.hypot(me.x - x, me.y - y))),
    due = (reach: number): boolean => {
      const { month, style } = world.get();
      return (
        !past() &&
        far() < reach &&
        stands({ month: Math.round(month), day: day().day, frozen: openIce(uni.uSeason.value.x), city: style })
      );
    };
  const drop = (): void => {
    for (const m of up) {
      scene.remove(m);
      m.geometry.dispose();
    }
    up = [];
    next = null;
    asked = false;
    his = null;
    chute.lane = chute.skates = () => null;
    kept.delete("icecross");
  };
  return {
    lies: () => up.length > 0 && next === null,
    step: (dt: number): void => {
      if (next) {
        const { value, done } = next.next();
        if (!done) {
          up.push(value);
          scene.add(value);
          return;
        }
        next = null;
        Object.assign(chute, { lane: within, skates: carries });
        void import("./track-structure.ts").then(({ bars }) => {
          const posts = bars(track);
          if (up.length) kept.set("icecross", { box: boxOf(posts.map(({ x, y }) => [x, y])), posts });
        });
        return;
      }
      if ((waited += dt) < LOOK) return;
      waited = 0;
      if (up.length ? !due(GONE) : asked && !due(REACH)) {
        drop();
        return;
      }
      if (asked || !due(REACH)) return;
      asked = true;
      void import("./track-structure.ts").then(({ pieces }) => {
        if (asked) next = pieces(track);
      });
    },
  };
};
