export function walk(me, { go, turn, fast }, { wet }, dt) {
  const want = go > 0 ? (fast ? 5 : 1.9) * Math.min(1, go) : go < 0 ? -1.3 : 0;
  me.pace += (want - me.pace) * (1 - Math.exp(-dt * 8));
  const speed = Math.abs(me.pace) < 0.02 ? 0 : me.pace;
  me.yaw += turn * 2.6 * dt;
  me.lean = me.spin = 0;
  me.vx = Math.sin(me.yaw) * speed;
  me.vz = Math.cos(me.yaw) * speed;
  const ahead = (0.5 + Math.abs(speed) * dt) * Math.sign(speed);
  if (speed && wet(me.x + Math.sin(me.yaw) * ahead, me.z + Math.cos(me.yaw) * ahead)) me.vx = me.vz = 0;
}
