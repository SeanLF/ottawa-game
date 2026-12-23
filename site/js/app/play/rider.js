const G = 9.81;
const FALL = 1.3;
const HARD = 8;
const RANGE = 6000;
const LANE = 15 / 3.6;
const SKID = 2.6;
const HOP = { slow: 2.3, fast: 3.4 };
const LIFTS = 1.5;
const HALT = 0.8;
const DROP = 0.5;
const GEARS = {
  plain: { top: 5.6, fast: 8, push: 3.4, grip: 8.5, spin: 2.2 },
  electric: { top: 4.6, fast: 6.2, push: 2.4, grip: 7, spin: 1.7, help: { top: 7, fast: 32 / 3.6, push: 3.4 } },
  cargo: { top: 3.4, fast: 4.6, push: 1.5, grip: 5, spin: 1.2, help: { top: 5.8, fast: 7.4, push: 2.4 } },
};
const gearOf = (me) => (me.cargo ? GEARS.cargo : me.electric ? GEARS.electric : GEARS.plain);
const toward = (dt, rate) => 1 - Math.exp(-dt * rate);
const near = (v, most) => Math.max(-most, Math.min(most, v));

export const makeRider = (at) => ({
  ...{ x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, spin: 0, lean: 0, crank: 0, down: 0, clock: 0, pace: 0 },
  ...{ skid: 0, air: 0, wheel: 0, halt: 0 },
  ...{ bike: false, cargo: false, electric: false, charge: 0, lane: false, tram: null },
  ...at,
});

export function hop(me) {
  if (me.air || me.down > 0) return false;
  me.rise = HOP.slow + (HOP.fast - HOP.slow) * Math.min(1, Math.hypot(me.vx, me.vz) / 8);
  me.air = 0.001;
  return true;
}
function fly(me, floor, dt) {
  me.air += dt;
  me.rise -= G * dt;
  me.y += me.rise * dt;
  if (me.y > floor || me.rise > 0) return;
  me.y = floor;
  me.fell = -me.rise;
  me.air = 0;
}

export function steer(me, { go, turn, fast, brake, lift = false }, { ground, wet, snowy }, dt) {
  const gear = gearOf(me);
  const snow = snowy();
  me.clock += dt;
  let sin = Math.sin(me.yaw);
  let cos = Math.cos(me.yaw);
  let along = me.vx * sin + me.vz * cos;

  if (me.down > 0) {
    me.down -= dt;
    me.spin = 0;
    me.vx *= 1 - toward(dt, 4);
    me.vz *= 1 - toward(dt, 4);
    me.lean += ((me.down > 0.35 ? me.tip : 0) - me.lean) * toward(dt, me.down > 0.35 ? 9 : 7);
    me.y += (ground(me.x, me.z) - me.y) * toward(dt, 14);
    return null;
  }

  if (me.air) {
    fly(me, ground(me.x, me.z), dt);
    me.spin *= 1 - toward(dt, 6);
    me.lean += (0 - me.lean) * toward(dt, 5);
    return null;
  }

  const slope = (ground(me.x + sin * 0.8, me.z + cos * 0.8) - ground(me.x - sin * 0.8, me.z - cos * 0.8)) / 1.6;
  const share = Math.min(1, Math.max(0, go));
  const cut = me.lane ? LANE : gear.help && (fast ? gear.help.fast : gear.help.top);
  const helped = gear.help && me.charge > 0 && share > 0 && !brake && along < cut;
  const top = Math.max(fast ? gear.fast : gear.top, helped ? cut : 0) * share;
  const push = gear.push + (helped ? gear.help.push : 0);
  if (helped) me.charge = Math.max(0, me.charge - (Math.abs(along) * dt * (fast ? 1 : 0.6)) / RANGE);
  const stop = snow ? 2.8 : 7.5;
  const slowing = (brake || go < 0) && along > 0.2;
  me.halt = slowing ? HALT : go < 0 ? me.halt - dt : 0;
  if (slowing) along = Math.max(0, along - stop * dt);
  else if (brake || me.halt > 0) along -= along * toward(dt, 8);
  else if (go < 0) along += (-1.3 - along) * toward(dt, 3);
  else if (go > 0 && along < top) along += Math.min(push, (top - along) * 1.6) * dt;
  else along -= Math.sign(along) * Math.min(Math.abs(along), (0.3 + 0.012 * along * along) * dt);
  if (Math.abs(slope) > 0.04 || along) along -= G * near(slope, 0.6) * 0.7 * dt;
  if (slope > 0.9) along = Math.min(0, along);

  const speed = Math.abs(along);
  const up = lift && !slowing && !me.cargo && along > LIFTS ? 1 : 0;
  me.wheel += (up - me.wheel) * toward(dt, up ? 2.6 : 9);
  const sliding = slowing && speed > SKID && Math.abs(turn) > 0.3 ? 1 : 0;
  me.skid += (sliding - me.skid) * toward(dt, sliding ? 9 : 5);
  const grip = gear.grip * (snow ? 0.6 : 1);
  const most =
    Math.min(gear.spin, grip / Math.max(speed, 1)) *
    Math.min(1, 0.4 + speed / 2.5) *
    (1 + me.skid * 0.9) *
    (1 - me.wheel * 0.5);
  me.spin += (turn * most - me.spin) * toward(dt, 8);
  const slow = speed > 0.25 ? Math.max(0, 1 - speed / 2.6) : 0;
  const sway = Math.sin(me.clock * 5.3) * slow;
  const side = me.vx * cos - me.vz * sin;
  const forward = [sin * along + cos * side, cos * along - sin * side];
  me.yaw += (me.spin + sway * 0.3) * dt;
  sin = Math.sin(me.yaw);
  cos = Math.cos(me.yaw);
  const hold = toward(dt, (snow ? 2.6 : 16) * (1 - me.skid * 0.86));
  const across = (forward[0] * cos - forward[1] * sin) * (1 - hold);
  me.vx = sin * along + cos * across;
  me.vz = cos * along - sin * across;
  const tip = -Math.atan((me.spin * along) / G) * (1 + me.skid * 0.35);
  me.lean += (tip + sway * 0.08 - me.lean) * toward(dt, 9);
  me.crank += ((go > 0 && !brake ? along : 0) * dt) / 0.75;
  const floor = ground(me.x, me.z);
  if (me.y - floor > DROP) Object.assign(me, { air: 0.001, rise: 0 });
  else me.y += (floor - me.y) * toward(dt, 16);

  const v = Math.hypot(me.vx, me.vz);
  if (v < 0.05) return null;
  const reach = 0.9 + v * dt;
  if (!wet(me.x + (me.vx / v) * reach, me.z + (me.vz / v) * reach)) return null;
  me.vx = me.vz = 0;
  return v > 1 ? 'water' : null;
}

export function settle(me, [vx, vz]) {
  const lost = Math.hypot(vx - me.vx, vz - me.vz);
  if (me.down > 0 || lost < 0.8) return null;
  if (lost > HARD) {
    me.down = FALL;
    me.tip = me.lean < 0 ? -1.35 : 1.35;
    return 'fell';
  }
  const sin = Math.sin(me.yaw);
  const cos = Math.cos(me.yaw);
  const ahead = me.vx * sin + me.vz * cos;
  if (ahead > 0.5) me.yaw += near(Math.atan2(me.vx * cos - me.vz * sin, ahead), 0.5) * 0.6;
  return 'bump';
}
