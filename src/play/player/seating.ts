import { MathUtils } from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { wrap } from "../../base/core/angle-wrap.ts";
import { type Aboard, offered, type Seat } from "../../place/street/sitting/seat-registry.ts";
import { alights, landing, leaves, onWay, WALKS, type Way } from "../../place/street/sitting/sit-poses.ts";
import { parked } from "./move.ts";
import rows from "./seating.json" with { type: "json" };

interface Rest {
  seat: Seat;
  x: number;
  y: number;
  ground: number;
  low: number;
  t: number;
  long: number;
  up: boolean;
  turned: number;
  way: Way;
  free: boolean;
}

interface Sitter {
  x: number;
  y: number;
  look: number;
}

interface Ground {
  eye: number | null;
  indoors: () => boolean;
  standable: (x: number, y: number) => boolean;
  surface: (x: number, y: number, z: number) => number;
}

export const sunk = ({ seat: { on }, way }: Rest): number => (on?.stands ? 0 : way.there);

const sat = (to: Seat, { x, y, look }: Sitter, eye: number, calm: boolean): Rest => ({
  seat: to,
  x,
  y,
  ground: eye,
  low: eye,
  t: 0,
  long: calm
    ? rows.still
    : to.on
      ? Math.max(rows.board, Math.hypot(to.on.step.x - x, to.on.step.y - y) / rows.jog / WALKS)
      : rows.sit,
  up: false,
  turned: wrap(to.face + (to.looks ?? 0) - look),
  way: { x, y, foot: 0, there: 0 },
  free: !to.on,
});

const progress = ({ t, long, up }: Rest, closed: boolean, boards: boolean, dt: number) => {
  const pause = WALKS * rows.wait,
    before = closed && !up && t < WALKS ? Math.min(t, pause) : t,
    direction = up ? -1 : closed && before === pause ? 0 : 1,
    seconds = boards && (up || before > WALKS) ? rows.board : long;
  return { before, after: MathUtils.clamp(before + (direction * dt) / seconds, 0, 1) };
};

const alight = (r: Rest, on: Aboard, ground: Ground): void => {
  if (on.land) {
    const at = on.land();
    r.x = at.x;
    r.y = at.y;
    r.ground = at.z;
    return;
  }
  ground.eye = on.road;
  [r.x, r.y] = alights(on, ground.standable);
  r.ground = ground.surface(r.x, r.y, on.road + 1);
};

const tries = (rests: Rest, { on, way }: Frame, asks: boolean): boolean => {
  rests.free ||= !asks;
  if (!(asks && rests.free && !rests.up && rests.t > rows.rise)) return false;
  if (on?.open !== false || way.foot !== 1) return true;
  on.tries = true;
  rests.free = false;
  return false;
};

interface Frame {
  seat: Seat;
  on: Aboard | undefined;
  way: Way;
  face: number;
  there: number;
  x: number;
  y: number;
}

const sitMotion = (
  rests: Rest,
  frame: Frame,
  { me, m, ground }: { me: Sitter; m: Motion; ground: Ground },
  dt: number,
) => {
  const { seat: s, on, way, face, there: was, x, y } = frame;
  ({ x: me.x, y: me.y } = onWay(rests.t, rests, s, way));
  me.look += wrap(s.face - face) * was;
  if (!rests.up) {
    me.look += rests.turned * (way.there - was);
    m.face = wrap(m.face + wrap(s.face - m.face) * (was < 1 ? (way.there - was) / (1 - was) : 1));
  }
  if (!on) return;
  if (way.foot < 1 && Math.hypot(me.x - x, me.y - y) > rows.turnSpeed * dt)
    m.face = wrap(m.face + wrap(Math.atan2(me.y - y, me.x - x) - m.face) * (1 - Math.exp(-rows.turn * dt)));
  const under = ground.surface(me.x, me.y, rests.ground + 1);
  rests.low = ground.eye =
    way.foot < 1 ? under + (on.floor - under) * MathUtils.smoothstep(way.foot, rows.stepUp, 1) : on.floor;
};

export const seating = (me: Sitter, m: Motion, ground: Ground, steady: () => boolean) => {
  const sitter = { me, m, ground };
  let rests: Rest | null = null;

  const getsOff = (): boolean => {
    const on = rests?.seat.on,
      was = ground.eye;
    if (on?.open !== false) return true;
    ground.eye = on.road;
    const to = landing(on, ground.standable);
    ground.eye = was;
    return to !== null;
  };
  const gets = (): void => {
    if (!rests) return;
    if (rests.seat.on) {
      rests.up = true;
      return;
    }
    const [x, y] = leaves(rests.seat, rests, ground.standable),
      room = ground.indoors(),
      low = room ? rests.low : ground.surface(x, y, rests.low + 1);
    rests = { ...rests, x, y, low, ground: low, up: true };
  };
  const sit = (to: Seat | null): boolean => {
    if (!to) {
      if (!rests || rests.up || (offered.within && !getsOff())) return false;
      gets();
      return true;
    }
    if (rests || ground.eye === null) return false;
    rests = sat(to, me, ground.eye, steady());
    Object.assign(m, parked(m.face));
    return true;
  };
  const rise = (): void => {
    if (!rests) return;
    const {
      seat: { on, face },
    } = rests;
    if (!rests.up) gets();
    if (on && rests.t > WALKS) alight(rests, on, ground);
    ({ x: me.x, y: me.y, ground: ground.eye } = rests);
    if (!on) m.face = face;
    rests = null;
  };
  const step = (dt: number, asks: boolean, stopFalling: () => void): void => {
    if (!rests) return;
    const { seat: s, way } = rests,
      on = s.on,
      frame = { seat: s, on, way, face: s.face, there: way.there, x: me.x, y: me.y };
    on?.goes(dt);
    if (on?.align) {
      rests.turned = wrap(s.face - me.look);
      on.align = undefined;
    }
    if (on?.gone) {
      rise();
      return;
    }
    if (tries(rests, frame, asks)) gets();
    const { before, after } = progress(rests, on?.open === false, Boolean(on && !steady()), dt);
    rests.t = after;
    if (on && rests.up && before > WALKS && rests.t <= WALKS) alight(rests, on, ground);
    sitMotion(rests, frame, sitter, dt);
    stopFalling();
    m.vx = m.vy = 0;
    if (rests.up && rests.t === 0) rise();
  };
  return {
    get now(): Readonly<Rest> | null {
      return rests;
    },
    clear: (): void => {
      rests = null;
    },
    sit,
    getsOff,
    rise,
    step,
  };
};
