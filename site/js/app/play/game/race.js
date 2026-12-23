import { makePath } from '../../../core/game/route.js';

const RIDERS = [
  { id: 'moose', name: 'Moose Kearney', look: 7.29, coat: '#b8322c', pace: 6.3, fade: 0.9 },
  { id: 'therese', name: 'Little Thérèse', look: 3.59, coat: '#23577d', pace: 5.9, fade: 1.04 },
  { id: 'samir', name: 'Samir, the tall one', look: 9.88, coat: '#e0a02f', pace: 5.6, fade: 1 },
  { id: 'odette', name: 'Odette', look: 6.92, coat: '#8250b0', pace: 5.3, fade: 1.02 },
  { id: 'prof', name: 'The Professor', look: 12.1, coat: '#1a8f92', pace: 4.9, fade: 1.05 },
];
const SHOUTS = ['On your left!', 'À gauche!', 'Nice basket.', 'You steer like a councillor.', 'Tasse-toi, mon ami!'];
const ORDER = ['one', 'two', 'three', 'four', 'five'];
const COUNT = ['Trois', 'Deux', 'Un'];
const HERE = 11;
const REST = 1.4;
const SLICE = 2;
const PATIENCE = 45;
const { hypot, sin, cos, min, max, atan2 } = Math;

export function makeRace({ places, cast, routes, random, tell, done }) {
  const squares = ORDER.map((key) => places[key]);
  const legs = [];
  let search = null;
  let clock = 0;
  let count = 0;
  let going = false;
  let next = 0;
  let sly = false;
  let spotted = false;
  let waited = 0;
  const start = places.giver;

  const riders = RIDERS.map((r, i) => {
    const a = start.yaw ?? 0;
    const at = { x: start.x + cos(a) * (i - 2) * 1.3, z: start.z - sin(a) * (i - 2) * 1.3, yaw: a };
    const c = cast.put(`rider ${r.id}`, { ...r, ...at, bike: true });
    return { ...r, c, at, leg: 0, s: 0, rest: random() * 0.8, side: (i - 2) * 0.55, out: null, loud: 6 + i * 7 };
  });

  function plan() {
    const until = performance.now() + SLICE;
    while (legs.length < squares.length && performance.now() < until) {
      const [from, to] = [legs.length ? squares[legs.length - 1] : start, squares[legs.length]];
      search ??= routes.search(from, to);
      const { done: found, value } = search.next();
      if (!found) continue;
      legs.push(makePath(value ?? [from, to]));
      search = null;
    }
  }
  const gone = (leg, s) => leg * 10000 + s;
  function mine(me) {
    const to = squares[next];
    if (!to) return gone(squares.length, 0);
    return gone(next, max(0, (legs[next]?.length ?? 0) - hypot(to.x - me.x, to.z - me.z) * 1.15));
  }
  function ride(r, dt, me, ahead) {
    if (r.out !== null) {
      r.c.v = 0;
      return;
    }
    if (r.rest > 0) {
      r.rest -= dt;
      r.c.v *= 0.9;
      return;
    }
    const lead = gone(r.leg, r.s) - ahead;
    const pull = lead > 140 ? 0.86 : lead < -140 ? 1.08 : 1;
    r.c.v += (r.pace * r.fade ** r.leg * pull - r.c.v) * min(1, dt * 1.4);
    r.s += r.c.v * dt;
    const path = legs[r.leg];
    const p = path.at(r.s);
    const slow = min(1, dt * 7);
    const x = p.x + cos(p.yaw) * r.side;
    const z = p.z - sin(p.yaw) * r.side;
    const off = atan2(sin(p.yaw - r.c.yaw), cos(p.yaw - r.c.yaw));
    r.c.yaw += off * slow;
    r.c.lean += (-off * 0.5 - r.c.lean) * slow;
    r.c.x += (x - r.c.x) * min(1, dt * 6);
    r.c.z += (z - r.c.z) * min(1, dt * 6);
    r.loud -= dt;
    if (r.loud < 0 && hypot(r.c.x - me.x, r.c.z - me.z) < 7) {
      cast.say(r.c.id, SHOUTS[Math.floor(random() * SHOUTS.length)]);
      r.loud = 16 + random() * 12;
    }
    if (r.s < path.length) return;
    r.leg++;
    r.s = 0;
    r.rest = REST;
    if (r.leg === squares.length) r.out = clock;
  }
  const place = () => 1 + riders.filter((r) => r.out !== null).length;
  function finish(rank) {
    if (sly) done(spotted ? 'spotted' : rank === 1 ? 'sly' : 'placed');
    else done(rank === 1 ? 'won' : rank <= 3 ? 'placed' : 'lost');
  }

  return {
    get target() {
      return squares[min(next, squares.length - 1)];
    },
    get words() {
      return { n: `${min(next + 1, squares.length)}`, aim: squares[min(next, squares.length - 1)].name };
    },
    get rank() {
      return going ? 1 + riders.filter((r) => r.ahead).length : null;
    },
    get held() {
      return !going;
    },
    metro(seen) {
      sly = true;
      spotted ||= random() < min(0.9, seen * 0.3);
    },
    update(dt, me) {
      if (!going) {
        plan();
        const step = COUNT[Math.floor(count)];
        count += dt / 0.9;
        if (COUNT[Math.floor(count)] !== step && COUNT[Math.floor(count)]) tell(COUNT[Math.floor(count)]);
        if (count < COUNT.length + 0.5 || legs.length < squares.length) return;
        going = true;
        tell('Go! Vas-y!');
      }
      clock += dt;
      const ahead = mine(me);
      for (const r of riders) {
        ride(r, dt, me, ahead);
        r.ahead = r.out !== null || gone(r.leg, r.s) > ahead;
      }
      const to = squares[next];
      if (to && !me.tram && hypot(to.x - me.x, to.z - me.z) < HERE) {
        next++;
        const rank = 1 + riders.filter((r) => r.ahead).length;
        if (next === squares.length) finish(place());
        else
          tell(`Square ${next} of ${squares.length}. You are ${['first', 'second', 'third'][rank - 1] ?? 'behind'}.`);
        return;
      }
      if (riders.every((r) => r.out !== null)) waited += dt;
      if (waited > PATIENCE) done('lost');
    },
    end() {
      for (const r of riders) cast.drop(r.c.id);
    },
  };
}
