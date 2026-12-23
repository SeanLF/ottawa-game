import { gap } from '../../core/space.js';
import { PRONE_RISE, RISE_BLEND, SUPINE_RISE } from '../../vendor/slop/pedestrians.js';
import { Ragdoll } from '../../vendor/slop/ragdoll.js';

const FALLING = 0.95;
const UP = 1.95;
const LYING = 0.42;
const LOW = 1.2;

const OVER = 3.4;
const POINTS = 17;

const { abs, atan2, cos, hypot, max, min, sign, sin } = Math;
const smooth = (t) => t * t * (3 - 2 * t);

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

export function makeTumble({ space, ground }) {
  const doll = new Ragdoll();
  const points = new Float64Array(POINTS * 3);
  const bind = new Float64Array(POINTS * 3);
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

  function lie(rig) {
    const [px, pz] = [doll.pelvisX, doll.pelvisZ];
    const [hx, hz] = [doll.x[12] - px, doll.x[14] - pz];
    const { prone } = doll;
    lies = { x: px, z: pz, yaw: prone ? atan2(hx, hz) : atan2(-hx, -hz), keys: prone ? PRONE_RISE : SUPINE_RISE };
    lies.pose = rig.pose.slice();
  }

  return {
    get on() {
      return clock >= 0;
    },
    start(rig, { vx, vz }, up = OVER * 0.6, flip = OVER) {
      rig.ragdollPoints(points);
      rig.ragdollBind(bind);
      doll.start(points, bind, rig.s, vx, up, vz);
      const speed = hypot(vx, vz) || 1;
      const [ux, uz] = [vx / speed, vz / speed];
      for (let i = 0; i < POINTS; i++) {
        const [x, y, z] = [
          points[i * 3] - doll.pelvisX,
          points[i * 3 + 1] - doll.pelvisY,
          points[i * 3 + 2] - doll.pelvisZ,
        ];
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
        rig.fromRagdoll(doll.x);
        me.x = doll.pelvisX;
        me.z = doll.pelvisZ;
        me.y = ground(me.x, me.z);
        return false;
      }
      if (!lies) lie(rig);
      const { x, z, yaw, keys } = lies;
      const share = min(1, (clock - FALLING) / (UP - FALLING));
      const at = LYING + share * (keys.duration - LYING);
      rig.rise(at, x, z, yaw, ground(x, z), keys);
      if (at - LYING < RISE_BLEND) rig.blendPose(lies.pose, 1 - smooth((at - LYING) / RISE_BLEND));
      if (share < 1) return false;
      const step = keys.forward * rig.s;
      Object.assign(me, { x: x + sin(yaw) * step, z: z + cos(yaw) * step, yaw });
      clock = -1;
      return true;
    },
    stop() {
      clock = -1;
    },
  };
}
