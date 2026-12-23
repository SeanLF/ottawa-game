const { hypot, sin, cos, atan2, min, max, PI } = Math;
const SPEED = [4.4, 5.2, 6.3, 7.5];
const CREW = [0, 1, 2, 4];
const EYES = { day: 46, night: 27 };
const CONE = 1.35;
const CLOSE = 9;
const REACH = 2.1;
const NEXT = 1.7;
const HOLD = 0.35;
const THINK = 0.55;
const LEAVES = 3;
const GONE = 130;
const PATROL = 17;
const NAMES = ['okafor', 'proulx', 'third', 'fourth'];
const LINES = {
  spot: ['Excuse me. Pardon!', 'You, yes. Toi, là.', 'Stop there, please. S’il vous plaît.', 'Bicycle warden! Garde!'],
  lost: ['Where did they go?', 'I had them. Je les avais.', 'My knees.', 'Hm.'],
  bye: ['Bonne soirée.', 'Quiet again. Good.', 'I am writing nothing down.'],
};
const turn = (from, to, most) => {
  const by = atan2(sin(to - from), cos(to - from));
  return from + max(-most, min(most, by));
};

export function makeWardens({ cast, city, routes, book, random, whistle }) {
  let crew = [];
  let last = null;
  let hold = 0;

  const pick = (lines) => lines[Math.floor(random() * lines.length)];
  function clear(a, b) {
    const d = hypot(b.x - a.x, b.z - a.z);
    for (let t = 1.5; t < d; t += 1.5)
      if (city.blocked(a.x + ((b.x - a.x) * t) / d, a.z + ((b.z - a.z) * t) / d, 0)) return false;
    return true;
  }
  function sees(w, me, reach) {
    const d = hypot(me.x - w.c.x, me.z - w.c.z);
    if (me.tram || d > reach) return false;
    const off = atan2(me.x - w.c.x, me.z - w.c.z) - w.c.yaw;
    if (d > CLOSE && Math.abs(atan2(sin(off), cos(off))) > CONE) return false;
    return clear(w.c, me);
  }
  function arrive(me) {
    const id = NAMES.find((name) => !crew.some((w) => w.id === name));
    if (!id) return;
    for (let k = 0; k < 10; k++) {
      const a = random() * 2 * PI;
      const from = { x: me.x + sin(a) * (62 + k * 4), z: me.z + cos(a) * (62 + k * 4) };
      if (!city.open(from.x, from.z, 0.8) || (k < 6 && clear(from, me))) continue;
      const path = routes.find(from, me);
      if (!path) continue;
      const who = book.people[id] ?? { name: 'Warden', look: id === 'third' ? 7.66 : 12.47, coat: '#c9e02a' };
      const c = cast.put(`warden ${id}`, { ...who, ...from, bike: true, yaw: a + PI, pointed: true });
      crew.push({ id, c, path, to: 1, think: random() * THINK, saw: false, lost: 0, leaving: false });
      return;
    }
  }
  function go(w, goal) {
    w.path = routes.find(w.c, goal);
    w.to = 1;
  }
  function wander(w, near, reach) {
    const a = random() * 2 * PI;
    go(w, { x: near.x + sin(a) * reach, z: near.z + cos(a) * reach });
  }
  function ride(w, speed, dt) {
    const goal = w.path?.[w.to];
    const left = goal ? hypot(goal.x - w.c.x, goal.z - w.c.z) : 0;
    const v = goal ? speed : 0;
    w.c.v += (v - w.c.v) * min(1, dt * (v ? 2.5 : 12));
    if (!goal) return;
    const yaw = atan2(goal.x - w.c.x, goal.z - w.c.z);
    const was = w.c.yaw;
    w.c.yaw = turn(w.c.yaw, yaw, dt * 5);
    w.c.lean += (-(w.c.yaw - was) * 2.2 - w.c.lean) * min(1, dt * 6);
    const by = min(left, w.c.v * dt);
    w.c.x += (by * (goal.x - w.c.x)) / (left || 1);
    w.c.z += (by * (goal.z - w.c.z)) / (left || 1);
    if (left < 1.2) w.to++;
  }
  function leave(w) {
    if (w.leaving) return;
    w.leaving = true;
    cast.say(w.c.id, pick(LINES.bye));
    wander(w, w.c, 90);
  }

  return {
    get crew() {
      return crew;
    },
    call(me) {
      last = { x: me.x, z: me.z };
    },
    update(dt, me, { level, dark, risky, halt }) {
      const active = crew.filter((w) => !w.leaving);
      const reach = level > 0 ? (dark ? EYES.night : EYES.day) : risky ? PATROL : 0;
      if (active.length < max(CREW[level], risky ? 1 : 0) && !me.tram) arrive(me);
      let seen = false;
      for (const w of crew) {
        w.think -= dt;
        if (w.think < 0) {
          w.think = THINK;
          const sight = !w.leaving && sees(w, me, reach);
          if (sight && !w.saw) {
            cast.say(w.c.id, pick(LINES.spot));
            whistle();
          }
          if (sight) {
            last = { x: me.x + me.vx * 0.5, z: me.z + me.vz * 0.5 };
            w.lost = 0;
            go(w, last);
          } else if (w.saw) cast.say(w.c.id, pick(LINES.lost));
          else if (!w.leaving && (!w.path || w.to >= w.path.length)) {
            w.lost++;
            if (w.lost > LEAVES) leave(w);
            else wander(w, last ?? w.c, 12 + w.lost * 10);
          }
          w.saw = sight;
          if (reach === 0) leave(w);
        }
        seen ||= w.saw;
        const by = hypot(w.c.x - me.x, w.c.z - me.z);
        ride(w, by < NEXT || (halt && by < NEXT * 4) ? 0 : w.saw ? SPEED[max(1, level)] : SPEED[0], dt);
      }
      crew = crew.filter((w) => {
        const d = hypot(w.c.x - me.x, w.c.z - me.z);
        const off = d > GONE || (w.leaving && (d > 60 || !w.path || w.to >= w.path.length) && !clear(w.c, me));
        if (off) cast.drop(w.c.id);
        return !off;
      });
      const caught = crew.some((w) => w.saw && hypot(w.c.x - me.x, w.c.z - me.z) < REACH + (me.bike ? 0.5 : 0));
      hold = caught ? hold + dt : 0;
      return { seen, caught: hold > HOLD };
    },
    clear() {
      for (const w of crew) cast.drop(w.c.id);
      crew = [];
      hold = 0;
    },
  };
}
