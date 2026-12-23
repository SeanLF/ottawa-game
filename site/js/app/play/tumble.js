import { gap } from '../../core/space.js';
import { blend, FROM_BACK, FROM_FRONT, keyAt, LEAP, stance } from '../../core/stance.js';
import { Ragdoll } from '../../vendor/slop/ragdoll.js';

const FALLING = 0.95;
const UP = 1.95;
const SOFT = 0.35;
const LOW = 1.2;

const OVER = 3.4;
const POINTS = 17;

const { abs, atan2, hypot, max, min, sign } = Math;

function push(t, x, z, r, out) {
  if (gap(t, x, z) >= r) return false;
  const [dx, dz] = [x - t.x, z - t.z];
  if (t.l === undefined) {
    const far = hypot(dx, dz) || 1;
    Object.assign(out, { nx: dx / far, nz: dz / far, depth: r + t.r - far });
    return true;
  }
  const a = dx * t.cos + dz * t.sin;
  const b = dz * t.cos - dx * t.sin;
  const [ea, eb] = [abs(a) - t.l, abs(b) - t.d];
  const along = ea > eb;
  const [na, nb] = along ? [sign(a) || 1, 0] : [0, sign(b) || 1];
  Object.assign(out, { nx: na * t.cos - nb * t.sin, nz: na * t.sin + nb * t.cos, depth: r - max(ea, eb) });
  return true;
}

export function makeTumble({ space, ground, folk }) {
  const doll = new Ragdoll();
  const shown = new Float64Array(POINTS * 3);
  let bind = null;
  let clock = -1;
  let lies = null;

  const top = (x, z) => {
    let high = 0;
    space.near(x, z, 0.05, (t) => {
      if (!t.low && t.high < LOW && t.kind !== 'dock' && gap(t, x, z) < 0) high = max(high, t.high);
      return false;
    });
    return ground(x, z) + high;
  };
  const world = {
    ground: top,
    colliders(x, z, r) {
      const near = [];
      space.near(x, z, r, (t) => {
        if (!t.low && t.high >= LOW) near.push(t);
        return false;
      });
      return near;
    },
    contact: (t, x, y, z, r, out) => y - r < ground(x, z) + t.high && push(t, x, z, r, out),
  };

  function lie() {
    const [x, z] = [doll.pelvisX, doll.pelvisZ];
    const [hx, hz] = [doll.x[12] - x, doll.x[14] - z];
    const { prone } = doll;
    const yaw = prone ? atan2(hx, hz) : atan2(-hx, -hz);
    return { x, y: ground(x, z), z, yaw, keys: prone ? FROM_FRONT : FROM_BACK, from: doll.x.slice() };
  }

  return {
    get on() {
      return clock >= 0;
    },
    start(rig, { vx, vz }, up = OVER * 0.6, flip = OVER) {
      const body = folk.body(rig);
      const { points } = body;
      bind = body.bind;
      doll.start(points, bind, rig.scale, vx, up, vz);
      const speed = hypot(vx, vz) || 1;
      const [ux, uz] = [vx / speed, vz / speed];
      for (let i = 0; i < POINTS; i++) {
        const [x, y, z] = [doll.pelvisX, doll.pelvisY, doll.pelvisZ].map((v, k) => points[i * 3 + k] - v);
        doll.v[i * 3] += ux * y * flip;
        doll.v[i * 3 + 1] -= (x * ux + z * uz) * flip;
        doll.v[i * 3 + 2] += uz * y * flip;
      }
      doll.kick(ux, uz, min(5, speed * 0.6));
      lies = null;
      clock = 0;
    },
    update(dt, me, rig) {
      clock += dt;
      if (clock < FALLING) {
        doll.step(min(dt, 0.05), world, []);
        me.x = doll.pelvisX;
        me.z = doll.pelvisZ;
        me.y = ground(me.x, me.z);
        rig.stand(me.x, me.y, me.z, me.yaw);
        folk.limp(rig, dt, doll.x);
        return false;
      }
      lies ??= lie();
      const share = min(1, (clock - FALLING) / (UP - FALLING));
      blend(lies.from, stance(bind, keyAt(lies.keys, share), lies, shown), (clock - FALLING) / SOFT);
      me.x = (shown[0] + shown[3]) / 2;
      me.z = (shown[2] + shown[5]) / 2;
      me.y = ground(me.x, me.z);
      me.yaw = lies.yaw;
      folk.limp(rig.stand(me.x, me.y, me.z, me.yaw), dt, shown);
      if (share < 1) return false;
      clock = -1;
      return true;
    },
    stop() {
      clock = -1;
    },
  };
}

export function makeLeap(folk) {
  let bind = null;
  let clock = 0;
  const shown = new Float64Array(POINTS * 3);
  return (rig, me, dt) => {
    if (!me.air) {
      clock = 0;
      return false;
    }
    if (!clock) bind = folk.body(rig).bind;
    clock += dt;
    if (clock < 0.05) return false;
    const rise = min(1, max(0, 0.5 - (me.fall / me.leapt) * 0.5));
    const keys = hypot(me.vx, me.vz) > 1.5 ? LEAP.run : LEAP.still;
    folk.limp(rig, dt, stance(bind, keyAt(keys, rise * 0.9), rig, shown));
    return true;
  };
}
