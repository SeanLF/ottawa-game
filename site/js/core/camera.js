import { makeSpring, pull, put, toward, turn, within } from './spring.js';

/** @typedef {'foot' | 'bike' | 'tram'} Kind */
/** @typedef {{ x: number, y: number, z: number, yaw: number, vx: number, vz: number, spin: number, lean?: number }} Body */
/** @typedef {{ yaw: number, pitch: number, zoom: number }} Look */
/** @typedef {(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, r: number) => { wall: number, thin: number }} Cast */
/**
 * @typedef {object} Frame
 * @property {number} back
 * @property {number} up
 * @property {number} side
 * @property {number} pitch
 * @property {number} fov
 * @property {number} wide
 * @property {number} fast
 * @property {number} hold
 * @property {number} lead
 */

/** @type {Record<Kind, Frame>} */
const FRAMES = {
  foot: { back: 3.9, up: 1.5, side: 0.5, pitch: 0.12, fov: 52, wide: 6, fast: 6.5, hold: 15, lead: 0 },
  bike: { back: 5.2, up: 1.12, side: 0.32, pitch: 0.09, fov: 54, wide: 10, fast: 9, hold: 11, lead: 0.5 },
  tram: { back: 15, up: 3.4, side: 0, pitch: 0.24, fov: 60, wide: 0, fast: 9, hold: 22, lead: 0 },
};
const PARTS = /** @type {const} */ (['back', 'up', 'side', 'fov']);

export const REST = 2;
const SWING = 2.6;
const DRIFT = 1;
const LENS = 0.28;
const NEAREST = 0.55;
const PULL_IN = 22;
const LET_OUT = 3.2;
const WAIT = 0.25;
const FEELERS = [-0.42, 0.42];
const SIDEWAYS = [0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5];
const SOON = 0.4;
const TIGHT = 0.5;
const SLIP = 3.2;
const LIFT = 0.55;
const LOW = 0.32;
const JUMP = 5;
const CUT = 1.2;
const SINK = 0.7;
const DEEPEST = 0.42;
const FADE = 5.5;
const ROLL = 0.2;

const { sin, cos, min, max, hypot } = Math;

/** @typedef {(x: number, z: number) => { low: number, high: number } | null} Roof */

/** @param {{ calm?: boolean, clear: Cast, ground: (x: number, z: number) => number, roof?: Roof }} options */
export function makeCamera({ calm = false, clear, ground, roof = () => null }) {
  const at = { x: 0, y: 0, z: 0 };
  const aim = { x: 0, y: 0, z: 1 };
  const [px, py, pz] = [makeSpring(0), makeSpring(0), makeSpring(0)];
  const pose = { back: makeSpring(4), up: makeSpring(1.5), side: makeSpring(0.5), fov: makeSpring(52) };
  const arm = makeSpring(4);
  const lean = makeSpring(0);
  const sink = makeSpring(0);
  const duck = makeSpring(0);
  let shock = 0;
  let shook = 0;
  let roll = 0;
  /** @type {{ x: number, z: number, yaw: number } | null} */
  let was = null;
  let yaw = 0;
  let pitch = 0;
  let zoom = 1;
  let idle = REST;
  let wait = 0;
  let easing = 0;
  let slip = 0;

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} a
   * @param {number} far
   */
  const behind = (x, y, z, a, far) =>
    clear(x, y, z, -sin(a) * cos(pitch), sin(pitch), -cos(a) * cos(pitch), far, LENS).wall;

  /**
   * @param {Body} body
   * @param {number} y
   * @param {number} far
   * @param {number} speed
   * @param {number} dt
   */
  function dodge(body, y, far, speed, dt) {
    let want = 0;
    if (speed > 0.4 && idle > 0.35) {
      const [ux, uz] = [body.vx / speed, body.vz / speed];
      const step = clear(body.x, y, body.z, ux, 0, uz, speed * SOON, LENS).wall;
      const [x, z] = [body.x + ux * step, body.z + uz * step];
      const straight = min(behind(x, y, z, yaw, far), behind(body.x, y, body.z, yaw, far));
      if (straight < far * TIGHT) {
        const way = SIDEWAYS.find((a) => behind(x, y, z, yaw + a, far) > far * 0.7);
        want = way ? Math.sign(way) * SLIP * min(1, 1.6 - (straight / far) * 1.6) : 0;
      }
    }
    slip += (want - slip) * toward(9, dt);
    if (Math.abs(slip) > 0.01) yaw = turn(yaw + slip * dt);
  }

  /**
   * @param {Body} body
   * @param {Kind} kind
   */
  function cut(body, kind) {
    const frame = FRAMES[kind];
    yaw = body.yaw;
    pitch = frame.pitch;
    put(px, body.x);
    put(py, body.y);
    put(pz, body.z);
    put(lean, 0);
    for (const part of PARTS) put(pose[part], frame[part]);
    put(arm, frame.back * zoom);
    idle = REST;
    wait = 0;
    easing = 1;
  }

  /**
   * @param {Body} body
   * @param {Kind} kind
   * @param {number} speed
   * @param {number} dt
   */
  function swing(body, kind, speed, dt) {
    const frame = FRAMES[kind];
    easing = idle < REST || (speed < 0.4 && kind !== 'tram') ? 0 : min(1, easing + dt * 1.4);
    if (!easing) return;
    const off = turn(body.yaw + (kind === 'bike' ? body.spin * frame.lead : 0) - yaw);
    const rate = easing * min(1, 0.4 + speed / 6);
    yaw += kind === 'foot' ? sin(off) * DRIFT * rate * dt : off * toward(SWING * rate, dt);
    pitch += (frame.pitch - pitch) * toward(SWING * rate * 0.5, dt);
  }

  const camera = {
    at,
    aim,
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    get reach() {
      return arm.x;
    },
    get fov() {
      return pose.fov.x;
    },
    get roll() {
      return roll;
    },
    cut,
    /** @param {number} force */
    dip(force) {
      if (!calm) sink.v -= min(6, force * SINK);
    },
    /** @param {number} force */
    jolt(force) {
      if (!calm) shock = min(1, max(shock, force));
    },
    /**
     * @param {number} dt
     * @param {Body} body
     * @param {Kind} kind
     * @param {Look} look
     */
    update(dt, body, kind, look) {
      const frame = FRAMES[kind];
      if (!was || hypot(body.x - was.x, body.z - was.z) > JUMP || Math.abs(turn(body.yaw - was.yaw)) > CUT)
        cut(body, kind);
      was = { x: body.x, z: body.z, yaw: body.yaw };
      const speed = hypot(body.vx, body.vz);
      zoom = within(0.55, 2.4, zoom * look.zoom);
      idle = look.yaw || look.pitch ? 0 : idle + dt;
      yaw = turn(yaw + look.yaw);
      pitch = within(-0.75, 1.15, pitch + look.pitch);
      swing(body, kind, speed, dt);

      const quick = min(1, speed / frame.fast);
      for (const part of PARTS)
        pull(pose[part], frame[part] + (part === 'fov' && !calm ? frame.wide * quick * quick : 0), 5, dt);
      const hold = calm ? 60 : frame.hold;
      pull(px, body.x, hold, dt);
      pull(pz, body.z, hold, dt);
      pull(py, body.y, calm ? 30 : 11, dt);
      const axis = { x: px.x, y: py.x + pose.up.x, z: pz.x };
      const lag = hypot(px.x - body.x, pz.x - body.z);
      if (lag > 0.02) {
        const [lx, lz] = [(px.x - body.x) / lag, (pz.x - body.z) / lag];
        const kept = min(lag, clear(body.x, axis.y, body.z, lx, 0, lz, lag, LENS).wall);
        axis.x = body.x + lx * kept;
        axis.z = body.z + lz * kept;
      }

      if (kind !== 'tram') dodge(body, axis.y, pose.back.x * zoom, speed, dt);
      const [s, c] = [sin(yaw), cos(yaw)];
      const wanted = pose.side.x * min(1.6, zoom);
      const room = wanted > 0.01 ? clear(axis.x, axis.y, axis.z, -c, 0, s, wanted, LENS).wall : 0;
      pull(lean, min(wanted, room), room < lean.x ? 30 : 5, dt);
      const side = min(lean.x, max(0, room));
      const pivot = { x: axis.x - c * side, y: axis.y, z: axis.z + s * side };

      const [dx, dy, dz] = [-s * cos(pitch), sin(pitch), -c * cos(pitch)];
      const far = pose.back.x * zoom;
      const { wall, thin } = clear(pivot.x, pivot.y, pivot.z, dx, dy, dz, far, LENS);
      let soft = min(wall, thin);
      for (const a of FEELERS) soft = min(soft, far - (far - behind(pivot.x, pivot.y, pivot.z, yaw + a, far)) * 0.35);
      const floor = ground(pivot.x + dx * soft, pivot.z + dz * soft) + LOW;
      if (dy < 0) soft = min(soft, max(NEAREST, (floor - pivot.y) / dy));
      if (soft < arm.x - 0.001) {
        pull(arm, soft, PULL_IN, dt);
        wait = WAIT;
      } else {
        wait -= dt;
        if (wait <= 0) pull(arm, soft, LET_OUT, dt);
        else arm.v = 0;
      }
      if (arm.x > wall) put(arm, wall);
      const reach = max(0, arm.x);
      at.x = pivot.x + dx * reach;
      const short = 1 - within(0, 1, (reach - 0.3) / 1.5);
      const drop = max(-DEEPEST, pull(sink, 0, 10, dt));
      at.y = max(pivot.y + dy * reach + LIFT * short * short + drop, floor);
      at.z = pivot.z + dz * reach;
      const over = roof(at.x, at.z);
      at.y -= pull(duck, over && at.y < over.high ? max(0, at.y + LENS - over.low) : 0, 14, dt);
      shock *= Math.exp(-FADE * dt);
      shook += dt;
      const shake = shock * shock * 0.42;
      aim.x = at.x - dx * 10 - c * sin(shook * 47) * shake;
      aim.y = at.y - dy * 10 + sin(shook * 61 + 1) * shake;
      aim.z = at.z - dz * 10 + s * sin(shook * 47) * shake;
      const tip = calm || kind !== 'bike' ? 0 : (body.lean ?? 0) * ROLL;
      roll += (tip - roll) * toward(6, dt);
      return camera;
    },
  };
  return camera;
}
