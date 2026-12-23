const MOST = 5;
const RULE = { from: 9, to: 70 };
const APART = 13;
const GONE = 125;
const REACH = 2.4;
const RUN = 4.7;
const RUNS = 6;
const EVERY = 0.5;
const PAINT = ['#b8322c', '#23577d', '#e0a02f', '#d8d2c4', '#8250b0', '#1f6b5e', '#d9578f'];
const { hypot, sin, cos, atan2, floor, PI } = Math;

export function makeOwners({ places, cast, city, random }) {
  let spots = [];
  let wait = 0;
  let born = 0;

  const any = (list) => list[floor(random() * list.length)];
  function add(me) {
    const door = places.find({ kind: random() < 0.6 ? 'food' : 'shop', ...RULE }, me);
    if (!door || spots.some((s) => hypot(s.x - door.x, s.z - door.z) < APART)) return;
    const [ox, oz] = [sin(door.yaw), cos(door.yaw)];
    for (const side of [1, -1]) {
      const [sx, sz] = [cos(door.yaw) * side, -sin(door.yaw) * side];
      const at = { x: door.x + sx * 1.7 - ox * 1.05, z: door.z + sz * 1.7 - oz * 1.05 };
      const by = { x: door.x - sx * 0.9 + ox * 0.5, z: door.z - sz * 0.9 + oz * 0.5 };
      if (!city.open(at.x, at.z, 0.2) || !city.open(by.x, by.z, 0.3)) continue;
      const id = `owner ${++born}`;
      const yaw = door.yaw + PI + (random() - 0.5);
      cast.put(id, { name: '', look: 1 + floor(random() * 700) / 7, ...by, yaw, act: any(['phone', 'phone', 'idle']) });
      spots.push({ id, ...at, yaw: door.yaw + PI / 2, tip: side, paint: any(PAINT), gone: false, runs: 0 });
      return;
    }
  }
  function chase(s, me, dt) {
    const c = cast.get(s.id);
    if (!c || s.runs <= 0) return;
    s.runs -= dt;
    const d = hypot(me.x - c.x, me.z - c.z);
    c.act = null;
    c.yaw = atan2(me.x - c.x, me.z - c.z);
    if (s.runs <= 0) c.waves = 2;
    if (d < 1.6 || s.runs <= 0) return;
    const [x, z] = [c.x + sin(c.yaw) * RUN * dt, c.z + cos(c.yaw) * RUN * dt];
    if (places.free(x, z, 0.3)) Object.assign(c, { x, z });
  }

  return {
    all: () => spots,
    near(me) {
      return spots.find((s) => !s.gone && hypot(s.x - me.x, s.z - me.z) < REACH) ?? null;
    },
    take(s, line) {
      s.gone = true;
      s.runs = RUNS;
      cast.say(s.id, line);
    },
    who: (s) => cast.get(s.id),
    update(dt, me) {
      for (const s of spots) chase(s, me, dt);
      spots = spots.filter((s) => {
        const stays = hypot(s.x - me.x, s.z - me.z) < GONE;
        if (!stays) cast.drop(s.id);
        return stays;
      });
      wait -= dt;
      if (wait > 0 || spots.length >= MOST) return;
      wait = EVERY;
      add(me);
    },
    draw(kit) {
      for (const s of spots)
        if (!s.gone)
          kit.put('bike', s.x, city.ground(s.x, s.z), s.z, { yaw: s.yaw, roll: -0.17 * s.tip, colour: s.paint });
    },
    clear() {
      for (const s of spots) cast.drop(s.id);
      spots = [];
    },
  };
}
