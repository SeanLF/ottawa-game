import { me, uni } from "../../base/core/runtime-globals.ts";
import type { CrowdState } from "./crowd-state.ts";
import { bumps, type Gait, gives, walks as paces, sideOf, skirts } from "./gait.ts";
import { apart, enters as entersAt, staying } from "./obstacles.ts";
import { orca } from "./orca.ts";
import { NONE } from "./people-arriving.ts";
import type { Near, Part, Person, World } from "./person.ts";
import { berth } from "./personal-space.ts";
import { HURRY } from "./reporter-animations.ts";
import { isLow } from "./unhoused.ts";
import { may } from "./walkability.ts";
import { ENDS } from "./walking-animations.ts";
import { dry } from "./walking-ground.ts";
import { beside, heads, keeps, keepsPace, lagOf, narrower, type Spot, tucks, yields } from "./walking-together.ts";

interface Needs {
  him: { x: number; y: number; vx: number; vy: number };
  parts: WeakMap<Person, Part>;
  people: Person[];
  planted: (x: number, y: number) => boolean;
  settle: (p: { x: number; y: number; z: number; face: number }, dt: number) => void;
  world: World;
}

const CATCHES = 1.15,
  CLOSEST = 10,
  EACH = 4,
  ELBOW = 0.5,
  PASS = 0.55,
  ROUND = 0.75,
  SIGHT = 5,
  SKIN = 0.27,
  SOON = 1.3;
export const HEEDS = 1.7,
  HIM = 0.85,
  NOWAY = { x: 0, y: 0 };

export const keepingDistance = (state: CrowdState, needs: Needs) => {
  const { him, parts, people, planted, settle, world } = needs;
  const avoid = orca(),
    close: Person[] = [],
    off: number[] = [],
    pal: Spot = { x: 0, y: 0, face: 0 };
  const about = (p: Person): Iterable<Near> => {
    if (!p.about || (state.frame + p.own) % EACH === 0) p.about = staying(world.posts?.(p.x, p.y) ?? NONE, p.x, p.y);
    return p.about;
  };
  const open = (x: number, y: number): boolean =>
    !world.solid(x, y) && (state.self ? may(world, x, y, state.self.z, state.self) : dry(world, x, y));
  const push = (a: number, b: number, room: number, force: number): void => {
    const [dx, dy] = apart(a, b, room, force);
    if (dx || dy) {
      state.gx += dx;
      state.gy += dy;
    }
  };
  const taken = (x: number, y: number): boolean => {
    for (const o of people)
      if (Math.abs(o.x - x) < ELBOW && Math.abs(o.y - y) < ELBOW && o !== state.self) {
        const q = parts.get(o);
        if (q && !q.gait.v && q.lead !== state.self && Math.hypot(o.x - x, o.y - y) < ELBOW) return true;
      }
    return false;
  };
  const room = (x: number, y: number): boolean => open(x, y) && !planted(x, y) && !taken(x, y);
  const side = (): 0 | 1 | -1 => (state.self ? sideOf(state.self.x, state.self.y, state.headed, room) : 0);
  const leads = (way: number): boolean => {
    if (!state.self) return true;
    for (const d of [0.6, 1.2, 1.8]) {
      const x = state.self.x + Math.cos(way) * d,
        y = state.self.y + Math.sin(way) * d;
      if (!open(x, y) || taken(x, y)) return false;
      for (const q of about(state.self)) if (Math.hypot(q.x - x, q.y - y) < q.r + 0.3) return false;
    }
    return true;
  };
  const among = (
    p: Person,
    part: Part,
    way: number,
    pace: number,
    his: number,
    walls: boolean,
  ): { x: number; y: number } => {
    avoid.begin(p.x, p.y, part.gait.vx, part.gait.vy);
    if (walls)
      for (const q of about(p))
        if (Math.hypot(q.x - p.x, q.y - p.y) < q.r + 2.6)
          avoid.near(q.x, q.y, q.vx ?? 0, q.vy ?? 0, q.r + SKIN, 1, 1, true);
    if (his) avoid.near(him.x, him.y, him.vx, him.vy, his, 1, 1.2);
    close.length = off.length = 0;
    for (const o of people) {
      const dx = o.x - p.x,
        dy = o.y - p.y;
      if (
        o === p ||
        dx > SIGHT ||
        dx < -SIGHT ||
        dy > SIGHT ||
        dy < -SIGHT ||
        Math.abs(o.z - p.z) > 2 ||
        part.told?.by === o ||
        parts.get(o)?.lead === p
      )
        continue;
      const far = dx * dx + dy * dy;
      let k = close.length < CLOSEST ? close.length : far < off[CLOSEST - 1] ? CLOSEST - 1 : -1;
      if (k < 0) continue;
      for (; k > 0 && off[k - 1] > far; k -= 1) {
        off[k] = off[k - 1];
        close[k] = close[k - 1];
      }
      off[k] = far;
      close[k] = o;
    }
    for (const o of close) {
      const other = parts.get(o),
        g = other?.gait,
        moves = !!g && (g.v > 0 || g.waits),
        lies = other?.told?.lies === true || isLow(other?.shown ?? "");
      avoid.near(
        o.x,
        o.y,
        g?.vx ?? 0,
        g?.vy ?? 0,
        lies ? berth({ walks: false, lies }, false) * 0.8 : moves || part.lead === o ? PASS : ROUND,
        moves && part.lead !== o ? 0.5 : 1,
        SOON,
      );
    }
    return avoid.solve(Math.cos(way) * pace, Math.sin(way) * pace, pace * 1.15);
  };
  const enters = (p: Person, x: number, y: number): boolean => entersAt(p, x, y, about(p));
  const follows = (p: Person, part: Part, lead: Person, dt: number): void => {
    const first = parts.get(lead);
    if (first)
      first.lag = Math.max(first.lag, lagOf(Math.hypot(lead.x - p.x, lead.y - p.y), part.does.side, part.does.back));
    if (p.shy) {
      const g = part.gait,
        [ax, ay] = yields(p, p.shy),
        way = Math.atan2(ay, ax);
      state.self = p;
      const free = among(p, part, way, HEEDS, me.lift < 3 ? HIM : 0, true);
      p.face = paces(g, p.face, way, HEEDS, free.x, free.y, uni.uT.value, dt, 1.2, true);
      moves(p, g, g.v, dt, true, true);
      return;
    }
    const g = part.gait,
      t = uni.uT.value,
      v = first?.gait.v ?? 0,
      { side: hand, back } = part.does,
      k = (part.keeps ??= keeps());
    state.self = p;
    pal.x = lead.x;
    pal.y = lead.y;
    pal.face = heads(k, lead.face, v, back, dt);
    const over = hand * k.over,
      [wx, wy] = beside(pal, over, back),
      [tx, ty] = tucks(k, room(wx, wy) && !world.track?.(wx, wy, 0.25), t, dt)
        ? beside(pal, ...narrower(over, back))
        : [wx, wy],
      { way: wish, pace } = keepsPace(
        k,
        tx - p.x,
        ty - p.y,
        v,
        Math.max(lead.pace || 1.1, part.asks?.ahead === false ? HURRY : 0),
        t,
        dt,
      );
    state.headed = wish;
    if (pace > ENDS) gives(g, t, p.own, side);
    else g.round = 0;
    const way = g.round ? skirts(g, wish, dt, leads) : wish,
      free = pace > ENDS ? among(p, part, way, pace, me.lift < 3 ? HIM : 0, true) : NOWAY;
    p.face = paces(g, p.face, way, pace, free.x, free.y, t, dt, Math.min(CATCHES, Math.max(1, pace / 1.5)));
    moves(p, g, g.v, dt, true, true);
  };
  const clearOf = (x: number, y: number): boolean => {
    if (!open(x, y)) return false;
    if (state.self) for (const q of about(state.self)) if (Math.hypot(q.x - x, q.y - y) < q.r + 0.1) return false;
    return true;
  };
  const moves = (p: Person, g: Gait, v: number, dt: number, walls: boolean, passes: boolean): void => {
    if (!v) return;
    const x = p.x + Math.cos(p.face) * v * dt,
      y = p.y + Math.sin(p.face) * v * dt;
    if (
      may(world, x, y, p.z, p) &&
      !(walls && enters(p, x, y)) &&
      (passes || !world.solid(x, y) || world.solid(p.x, p.y))
    ) {
      p.x = x;
      p.y = y;
    } else {
      p.side *= 0.5;
      if (parts.get(p)?.told) g.v = 0;
      else bumps(g, uni.uT.value);
    }
    settle(p, dt);
  };
  return { about, among, clearOf, follows, leads, moves, open, push, side };
};
