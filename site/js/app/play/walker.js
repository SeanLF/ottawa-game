import { turn, within } from '../../core/spring.js';

const PACE = { walk: 1.55, jog: 3.4, sprint: 6.6 };
const PUSH = { walk: 7, jog: 9, sprint: 7.5 };
const STOP = 8.5;
const PLANT = 13;
const SPIN = 11;
const GRIP = 21;
const ABOUT = 2;
const JUMP = { still: 3.1, run: 4 };
const HARD_LANDING = 9.5;
const G = 9.81;

const { abs, atan2, cos, hypot, max, min, sin } = Math;

function slide(me, heading, speed, dt) {
  const along = atan2(me.vx, me.vz);
  const blocked = me.pace > 0.8 && speed > 0.25 && speed < me.pace * 0.93 && abs(turn(along - heading)) < 1.45;
  if (blocked) me.along = along;
  me.slide = within(0, 1, (me.slide ?? 0) + (blocked ? 9 : -2.5) * dt);
  return me.slide ? heading + turn(me.along - heading) * 0.86 * me.slide : heading;
}

export function jump(me) {
  if (me.fall || me.air) return false;
  const run = min(1, hypot(me.vx, me.vz) / PACE.sprint);
  me.fall = me.leapt = JUMP.still + (JUMP.run - JUMP.still) * run;
  me.air = 0.001;
  return true;
}

export function land(me, dt) {
  if (me.fall) {
    me.air = (me.air ?? 0) + dt;
    me.drop = min(me.drop ?? 0, me.fall);
    return 0;
  }
  const force = me.air > 0.12 ? -(me.drop ?? 0) : 0;
  me.air = me.drop = 0;
  if (force > HARD_LANDING) me.pace *= 0.2;
  return force;
}
export const fellHard = (force) => force > HARD_LANDING;

export function walk(me, { ahead, side, facing, how = 'jog' }, { wet }, dt) {
  const tilt = min(1, hypot(ahead, side));
  const speed = hypot(me.vx, me.vz);
  const was = me.yaw;
  me.pace = min(me.pace, speed + 1.5);
  if (me.air > 0.12) {
    if (tilt > 0.05) me.yaw += within(-2 * dt, 2 * dt, turn(facing + atan2(side, ahead) - me.yaw));
    me.vx = sin(me.yaw) * me.pace;
    me.vz = cos(me.yaw) * me.pace;
    return;
  }
  let want = 0;
  let brake = STOP;
  if (tilt > 0.05) {
    const heading = slide(me, facing + atan2(side, ahead), speed, dt);
    const off = turn(heading - me.yaw);
    if (abs(off) > ABOUT && me.pace > 2.4) brake = PLANT;
    else {
      const most = min(SPIN, GRIP / max(1, me.pace)) * dt;
      me.yaw += within(-most, most, off * min(1, dt * 16));
      want = PACE[how] * tilt * max(0, cos(within(-1.5, 1.5, off * 0.75)));
    }
  }
  const push = PUSH[how] * (1.25 - 0.7 * min(1, me.pace / PACE[how]));
  me.pace = want > me.pace ? min(want, me.pace + push * dt) : max(want, me.pace - brake * dt);
  me.spin = turn(me.yaw - was) / dt;
  me.lean += (-atan2(me.spin * me.pace, G) * 0.45 - me.lean) * min(1, dt * 9);
  me.vx = sin(me.yaw) * me.pace;
  me.vz = cos(me.yaw) * me.pace;
  const reach = 0.5 + me.pace * dt;
  if (me.pace && wet(me.x + sin(me.yaw) * reach, me.z + cos(me.yaw) * reach)) me.vx = me.vz = me.pace = 0;
}
