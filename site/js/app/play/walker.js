import { turn, within } from '../../core/spring.js';

const PACE = { walk: 1.55, jog: 3.3, sprint: 6.3 };
const PUSH = { walk: 7, jog: 8, sprint: 7 };
const STOP = 13;
const SPIN = 11;

function slide(me, heading, speed, dt) {
  const along = Math.atan2(me.vx, me.vz);
  const blocked = me.pace > 0.8 && speed > 0.25 && speed < me.pace * 0.93 && Math.abs(turn(along - heading)) < 1.45;
  if (blocked) me.along = along;
  me.slide = within(0, 1, (me.slide ?? 0) + (blocked ? 9 : -2.5) * dt);
  return me.slide ? heading + turn(me.along - heading) * 0.86 * me.slide : heading;
}

export function walk(me, { ahead, side, facing, how = 'jog' }, { wet }, dt) {
  const tilt = Math.min(1, Math.hypot(ahead, side));
  const speed = Math.hypot(me.vx, me.vz);
  me.pace = Math.min(me.pace, speed + 1.5);
  let want = 0;
  if (tilt > 0.05) {
    const heading = slide(me, facing + Math.atan2(side, ahead), speed, dt);
    const off = turn(heading - me.yaw);
    const most = SPIN * dt * (speed > 4 ? 0.6 : 1);
    me.yaw += within(-most, most, off * Math.min(1, dt * 16));
    want = PACE[how] * tilt * Math.max(0, Math.cos(within(-1.5, 1.5, off * 0.8)));
  }
  me.pace = want > me.pace ? Math.min(want, me.pace + PUSH[how] * dt) : Math.max(want, me.pace - STOP * dt);
  me.lean = me.spin = 0;
  me.vx = Math.sin(me.yaw) * me.pace;
  me.vz = Math.cos(me.yaw) * me.pace;
  const reach = 0.5 + me.pace * dt;
  if (me.pace && wet(me.x + Math.sin(me.yaw) * reach, me.z + Math.cos(me.yaw) * reach)) me.vx = me.vz = me.pace = 0;
}
