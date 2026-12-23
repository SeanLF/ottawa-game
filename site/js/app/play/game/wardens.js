import { HIDE, makeCrew } from '../../../core/game/crew.js';

const JUMP = 4;
const AGAIN = 6;
const TALKS = 2;
const { hypot, floor, sin, cos, atan2, PI } = Math;

export function makeWardens({ cast, places, ways, book, random }) {
  const { sees: clear, free, tight } = places;
  const crew = makeCrew({ clear, free, tight, wide: ways.clear, search: ways.search, random });
  const people = Object.keys(book.people).filter((id) => book.people[id].warden);
  const names = new Map();
  let was = null;
  let runner = null;

  const pick = (lines) => lines[floor(random() * lines.length)];
  const idOf = (id) => `warden ${names.get(id)}`;
  const say = (id, what) => cast.say(idOf(id), pick(book.calls[what]));
  function run(me, looks, dt) {
    const step = was && dt > 0 ? hypot(me.x - was.x, me.z - was.z) : JUMP;
    const [vx, vz] = step < JUMP ? [(me.x - was.x) / dt, (me.z - was.z) / dt] : [0, 0];
    was = { x: me.x, z: me.z };
    runner = { ...was, vx, vz, looks, aboard: Boolean(me.tram) };
    return runner;
  }
  function come(w) {
    const taken = [...names.values()];
    const name = people.find((p) => !taken.includes(p)) ?? `${people[0]} ${w.id}`;
    names.set(w.id, name);
    const person = book.people[name] ?? book.people[people[0]];
    cast.put(idOf(w.id), { ...person, x: w.x, z: w.z, yaw: w.yaw, bike: true });
  }
  function show() {
    for (const w of crew.crew) {
      const c = cast.get(idOf(w.id));
      if (c) Object.assign(c, { x: w.x, z: w.z, yaw: w.yaw, v: w.v, lean: w.lean });
    }
  }
  const closest = () =>
    runner &&
    crew.crew.reduce(
      (a, b) => (!a || hypot(b.x - runner.x, b.z - runner.z) < hypot(a.x - runner.x, a.z - runner.z) ? b : a),
      null,
    );

  return {
    get mood() {
      return crew.mood;
    },
    get grip() {
      return crew.grip;
    },
    left: crew.left,
    wait: (level) => crew.left(level) * HIDE[level],
    say,
    nameOf: (id) => names.get(id) ?? people[0],
    at: (id) => crew.crew.find((w) => w.id === id) ?? closest(),
    any: () => pick(people),
    watched: (dark) => Boolean(runner) && crew.watched(runner, dark),
    hear() {
      const w = closest();
      if (!w || !crew.hear(runner)) return false;
      say(w.id, 'heard');
      return true;
    },
    start() {
      crew.start(runner);
    },
    fled() {
      const w = closest();
      if (w) say(w.id, 'ran');
    },
    marks: () => [
      ...crew.crew.map(({ x, z, yaw, sees, duty }) => ({ x, z, yaw, sees, kind: duty === 'leave' ? 'off' : 'warden' })),
      ...(crew.mood === 'search' && crew.trace ? [{ x: crew.trace.x, z: crew.trace.z, kind: 'last' }] : []),
    ],
    update(dt, me, { level, dark, looks }) {
      const news = crew.update(dt, run(me, looks, dt), { level, dark });
      for (const n of news) {
        if (n.do === 'came') come(crew.crew.find((w) => w.id === n.id));
        else if (n.do === 'left') {
          cast.drop(idOf(n.id));
          names.delete(n.id);
        } else if (n.do === 'spotted') say(n.id, random() * AGAIN < level ? 'again' : 'spot');
        else if (n.do === 'lost' || n.do === 'quit') say(n.id, n.do);
      }
      show();
      return news;
    },
    face(me) {
      const w = closest();
      if (!w) return me.yaw;
      cast.hush(idOf(w.id));
      const from = atan2(w.x - me.x, w.z - me.z);
      for (const by of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, PI]) {
        const at = { x: me.x + sin(from + by) * TALKS, z: me.z + cos(from + by) * TALKS };
        if (!free(at.x, at.z, 0.4)) continue;
        Object.assign(w, at, { yaw: from + by + PI });
        return from + by;
      }
      return from;
    },
    halt() {
      for (const w of crew.crew) w.v = w.lean = 0;
      show();
    },
    calm: crew.calm,
    clear() {
      for (const id of names.keys()) cast.drop(idOf(id));
      names.clear();
      crew.clear();
      was = null;
    },
  };
}
