import type { Point } from "./marks.ts";

export type Three = [u: number, v: number, h: number];
export type Swing = "forehand" | "backhand";
export interface Contact {
  frame: number;
  frames: number;
  fps: number;
  at: Three;
  path: Point[];
}
export interface Ball {
  ball: number;
  bounce: number;
  slide: number;
  loft: number[];
  over: number;
  deep: number[];
}
export interface Ways {
  pace: number;
  walk: number;
  react: number;
  rest: number[];
  end: number;
}
export interface Arc {
  from: number;
  to: number;
  at: Three;
  go: Three;
  roll: boolean;
}
interface Leg {
  from: number;
  to: number;
  act: "rest" | "raise" | "lower" | "ready" | "step" | Swing;
  a: Point;
  b: Point;
}
export interface Player {
  side: 1 | -1;
  home: Point;
  lane: [number, number];
  swings: Record<Swing, Contact>;
  legs: Leg[];
  you?: boolean;
}
export interface Hit {
  at: number;
  who: number;
  how: Swing;
  spot: Three;
}
export interface Court {
  long: number;
  wide: number;
  net: number;
  ends: number;
  sides: number;
}
export interface Match {
  court: Court;
  ball: Ball;
  ways: Ways;
  players: Player[];
  arcs: Arc[];
  hits: Hit[];
  next: Hit;
  turn: number;
  strokes: number;
  lying: { at: Three; since: number }[];
  waits: { until: number } | null;
  won: { you: number; they: number };
}
export interface Stance {
  at: Point;
  act: string;
  k: number;
}
const G = 9.81,
  CYCLE = 1.2,
  STEPS = 12,
  NEUTRAL = 0.18;
const ease = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
const between = ([a, b]: number[], chance: () => number) => a + (b - a) * chance();
export const placeOf = ({ from, to, at, go, roll }: Arc, t: number): Three => {
  const s = Math.max(0, Math.min(to - from, t - from)),
    long = to - from,
    q = roll ? s - (s * s) / (2 * long) : s;
  return [at[0] + go[0] * q, at[1] + go[1] * q, roll ? at[2] : at[2] + go[2] * s - (G * s * s) / 2];
};
/** The flight of a ball that goes over the net, bounces once in the court and comes down to the next contact. The flattest one that clears. */
const flight = (
  from: Three,
  to: Three,
  at: number,
  { long, net }: Court,
  { ball, bounce, slide, loft, over }: Ball,
  more = 0,
): Arc[] | null => {
  const way = Math.sign(to[0] - from[0]),
    far = Math.abs(to[0] - from[0]),
    dv = to[1] - from[1],
    clear = net + ball + over;
  for (let s = loft[0] + more; s < 2.6; s += 0.02) {
    const low = from[2] - ball,
      vz = (G * s) / 2 - low / s,
      up = bounce * ((G * s) / 2 + low / s),
      left = up * up - 2 * G * (to[2] - ball);
    if (left < 0) continue;
    const t = (up + Math.sqrt(left)) / G,
      whole = s + slide * t,
      fast = far / whole,
      over0 = Math.abs(from[0]) / fast,
      land = from[0] + way * fast * s;
    if (over0 > s || from[2] + vz * over0 - (G * over0 * over0) / 2 < clear || Math.abs(land) > long / 2 - 0.25)
      continue;
    const go: Three = [way * fast, dv / whole, vz];
    return [
      { from: at, to: at + s, at: from, go, roll: false },
      {
        from: at + s,
        to: at + s + t,
        at: [land, from[1] + go[1] * s, ball],
        go: [go[0] * slide, go[1] * slide, up],
        roll: false,
      },
    ];
  }
  return null;
};
/** What a ball does when nobody hits it: it bounces lower and lower, comes back from the fence and rolls out. */
const settle = (from: Arc, { ends, sides }: Court, { ball, bounce, slide }: Ball): Arc[] => {
  const out: Arc[] = [];
  let at = placeOf(from, from.to),
    go: Three = [from.go[0], from.go[1], from.go[2] - G * (from.to - from.from)],
    t = from.to;
  for (let k = 0; k < 9; k += 1) {
    const down = (go[2] + Math.sqrt(Math.max(0, go[2] ** 2 + 2 * G * Math.max(0, at[2] - ball)))) / G,
      walls = [
        [ends, 0],
        [sides, 1],
      ]
        .map(([limit, q]) => (go[q] ? (Math.sign(go[q]) * (limit - ball) - at[q]) / go[q] : Infinity))
        .map((s) => (s > 1e-4 ? s : Infinity)),
      wall = Math.min(...walls),
      s = Math.min(down, wall),
      arc: Arc = { from: t, to: t + s, at, go, roll: false };
    if (s > 1e-3) out.push(arc);
    at = placeOf(arc, t + s);
    go = [go[0], go[1], go[2] - G * s];
    t += s;
    if (wall < down) {
      const q = walls[0] < walls[1] ? 0 : 1;
      go[q] *= -0.18;
      continue;
    }
    at = [at[0], at[1], ball];
    go = [go[0] * slide, go[1] * slide, -go[2] * bounce * 0.86];
    if (go[2] < 0.9) break;
  }
  const speed = Math.hypot(go[0], go[1]),
    limit = (q: 0 | 1, most: number) =>
      go[q] ? Math.max(0, (Math.sign(go[q]) * (most - ball) - at[q]) / go[q]) * 2 : Infinity,
    long = Math.min(speed * 0.9, limit(0, ends), limit(1, sides));
  if (long > 0.05) out.push({ from: t, to: t + long, at: [at[0], at[1], ball], go: [go[0], go[1], 0], roll: true });
  return out;
};
const turned = (side: number, [left, ahead]: Point): Point => [-side * ahead, -side * left];
/** Where the feet stand at the contact, when the ball is met at this place. */
const feet = ({ side, swings }: Player, how: Swing, spot: Three): Point => {
  const { at } = swings[how],
    [u, v] = turned(side, [at[0], at[2]]);
  return [spot[0] - u, spot[1] - v];
};
const spotOf = ({ side, swings }: Player, how: Swing, [x, y]: Point): Three => {
  const { at } = swings[how],
    [u, v] = turned(side, [at[0], at[2]]);
  return [x + u, y + v, at[1]];
};
const pathOf = ({ side, swings }: Player, how: Swing, k: number): Point => {
  const { path } = swings[how],
    q = Math.max(0, Math.min(path.length - 1, k)),
    i = Math.floor(q),
    a = path[i],
    b = path[Math.min(path.length - 1, i + 1)],
    t = q - i;
  return turned(side, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
};
const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]],
  gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const begins = (p: Player, how: Swing) => p.swings[how].frame / p.swings[how].fps,
  ends = (p: Player, how: Swing) => (p.swings[how].frames - 1 - p.swings[how].frame) / p.swings[how].fps;
export const stanceOf = (player: Player, t: number): Stance => {
  const leg = player.legs.findLast((l) => l.from <= t) ?? player.legs[0],
    u = Math.max(0, Math.min(1, (t - leg.from) / (leg.to - leg.from || 1)));
  if (leg.act === "forehand" || leg.act === "backhand") {
    const own = player.swings[leg.act],
      k = Math.min(own.frames - 1, Math.max(0, t - leg.from) * own.fps);
    return { at: add(leg.a, pathOf(player, leg.act, k)), act: leg.act, k };
  }
  if (leg.act === "step") {
    const s = ease(u),
      left = (leg.b[1] - leg.a[1]) * -player.side >= 0,
      far = gap(leg.a, leg.b),
      many = Math.max(1, Math.round(far / CYCLE));
    return {
      at: [leg.a[0] + (leg.b[0] - leg.a[0]) * s, leg.a[1] + (leg.b[1] - leg.a[1]) * s],
      act: left ? "step-l" : "step-r",
      k: (NEUTRAL + many * s) * STEPS,
    };
  }
  if (leg.act === "ready") return { at: leg.a, act: "ready", k: Math.max(0, t - leg.from) * 14 };
  return { at: leg.a, act: "raise", k: leg.act === "rest" ? 0 : 9 * (leg.act === "raise" ? u : 1 - u) };
};
const endOf = (p: Player): { at: Point; t: number } => {
  const leg = p.legs[p.legs.length - 1];
  return { at: leg.act === "forehand" || leg.act === "backhand" ? stanceOf(p, leg.to).at : leg.b, t: leg.to };
};
const goes = (p: Player, to: Point, from: number, by: number): void => {
  const { at, t } = endOf(p),
    start = Math.max(from, t),
    far = gap(at, to);
  if (start > t + 1e-6) p.legs.push({ from: t, to: start, act: "ready", a: at, b: at });
  if (far < 0.06 || by - start < 0.12) return;
  p.legs.push({ from: start, to: by, act: "step", a: at, b: to });
};
const strikes = (p: Player, { how, at, spot }: Hit): void => {
  const stand = feet(p, how, spot),
    from = at - begins(p, how),
    { at: last, t } = endOf(p);
  if (from > t + 1e-6) p.legs.push({ from: t, to: from, act: "ready", a: last, b: last });
  p.legs.push({ from, to: at + ends(p, how), act: how, a: stand, b: stand });
};
const homes = (p: Player, by: number, { walk }: Ways): void => {
  if (p.you) return;
  const { at, t } = endOf(p),
    far = gap(at, p.home),
    time = Math.min(by - t, Math.max(0.45, far / walk));
  if (far < 0.25 || time < 0.3) return;
  const share = Math.min(1, (time * walk * 1.5) / far);
  goes(p, [at[0] + (p.home[0] - at[0]) * share, at[1] + (p.home[1] - at[1]) * share], t, t + time);
};
const serves = (m: Match, who: number, at: number): Hit => {
  const p = m.players[who],
    spot = spotOf(p, "forehand", p.home),
    ground = m.ball.ball,
    [u, v] = add(p.home, turned(p.side, [0.24, 0.42])),
    hand: Three = [u, v, 1.05];
  let up = 2,
    left = -1,
    down = 0,
    back = 0;
  for (; left < 0 && up < 6; up += 0.1) {
    down = (up + Math.sqrt(up * up + 2 * G * (hand[2] - ground))) / G;
    back = (G * down - up) * m.ball.bounce;
    left = back * back - 2 * G * (spot[2] - ground);
  }
  const t = (back + Math.sqrt(Math.max(0, left))) / G,
    whole = down + t,
    from = at - whole,
    go: Three = [(spot[0] - hand[0]) / whole, (spot[1] - hand[1]) / whole, up - 0.1];
  m.arcs.push(
    { from, to: from + down, at: hand, go, roll: false },
    {
      from: from + down,
      to: at,
      at: [hand[0] + go[0] * down, hand[1] + go[1] * down, ground],
      go: [go[0], go[1], back],
      roll: false,
    },
  );
  return { at, who, how: "forehand", spot };
};
export const match = (
  court: Court,
  ball: Ball,
  ways: Ways,
  swings: Record<Swing, Contact>[],
  chance: () => number,
  start = 0,
): Match => {
  const four = swings.length > 2,
    players = swings.map((own, k): Player => {
      const side = k % 2 ? 1 : -1,
        half = court.wide / 2,
        right = k < 2 ? 1 : -1,
        home: Point = [side * (court.long / 2 + between(ball.deep, () => 0.35)), four ? (side * right * half) / 2 : 0];
      return {
        side,
        home,
        lane: four ? [Math.min(0, side * right * half), Math.max(0, side * right * half)] : [-half, half],
        swings: own,
        legs: [{ from: start - 1, to: start, act: "rest", a: home, b: home }],
      };
    });
  const m = {
    court,
    ball,
    ways,
    players,
    arcs: [],
    hits: [],
    turn: Math.floor(chance() * players.length),
    strokes: 0,
    lying: [],
    waits: null,
    won: { you: 0, they: 0 },
  } as unknown as Match;
  opens(m, start + 0.8 + chance() * 2);
  return m;
};
const opens = (m: Match, at: number): void => {
  do m.turn = (m.turn + 1) % m.players.length;
  while (m.players[m.turn].you);
  m.strokes = 0;
  const old = m.arcs[m.arcs.length - 1];
  m.next = serves(m, m.turn, at + 1.4);
  if (old) m.lying = [...m.lying, { at: placeOf(old, old.to), since: m.arcs[m.arcs.length - 2].from }].slice(-3);
  m.players.forEach((p, k) => {
    if (p.you) return;
    const { at: last, t } = endOf(p),
      raise = Math.max(t, at - 0.6 + 0.15 * k);
    if (raise > t) p.legs.push({ from: t, to: raise, act: "rest", a: last, b: last });
    p.legs.push({ from: raise, to: raise + 0.5, act: "raise", a: last, b: last });
  });
  const server = m.players[m.turn],
    from = m.next.at - begins(server, "forehand");
  goes(server, add(feet(server, "forehand", m.next.spot), pathOf(server, "forehand", 0)), from - 0.75, from);
  strikes(server, m.next);
};
const closes = (m: Match, from: number, chance: () => number): void => {
  const last = m.arcs[m.arcs.length - 1].to,
    over = Math.max(from + 1, Math.min(last, from + 2.6)),
    rest = between(m.ways.rest, chance);
  for (const [k, p] of m.players.entries()) {
    if (p.you) continue;
    const { at, t } = endOf(p),
      pause = Math.max(t, from) + 0.35 + 0.2 * k;
    p.legs.push({ from: t, to: pause, act: "ready", a: at, b: at });
    goes(p, p.home, pause, pause + Math.max(0.7, gap(at, p.home) / (m.ways.walk * 0.7)));
    const e = endOf(p);
    p.legs.push({ from: e.t, to: e.t + 0.6, act: "lower", a: e.at, b: e.at });
  }
  opens(m, Math.max(over + rest, ...m.players.flatMap((p) => (p.you ? [] : [endOf(p).t + 0.7]))));
};
const nearest = (p: Player, at: Point, spot: [number, number]): Swing =>
  (spot[1] - at[1]) * -p.side < 0.1 ? "forehand" : "backhand";
/** A ball for the person at the keys: a slow one that comes down a step to the side of where they stand. */
const meets = (m: Match, hit: Hit, you: Player, chance: () => number): void => {
  const { court, ball, ways } = m,
    half = court.wide / 2,
    right = chance() < 0.7 ? 1 : -1,
    v = Math.max(0.3 - half, Math.min(half - 0.3, you.home[1] + you.side * right * (0.5 + 0.8 * chance())));
  for (
    let deep = Math.max(court.long * 0.3, Math.min(court.ends - 1.2, Math.abs(you.home[0]) - 0.4));
    deep < court.ends;
    deep += 0.4
  ) {
    const arcs = flight(hit.spot, [you.side * deep, v, 0.85], hit.at, court, ball, 0.3);
    if (!arcs) continue;
    const after = settle(arcs[1], court, ball);
    m.arcs.push(...arcs, ...after);
    m.next = { ...hit, at: Infinity };
    m.waits = { until: (after.find((a) => placeOf(a, a.to)[2] < ball.ball + 0.02) ?? after[0]).to + 0.1 };
    homes(m.players[hit.who], arcs[1].to + ways.react, ways);
    return;
  }
  throw new Error("no way to the player");
};
/** One stroke: the hitter sends the ball, somebody on the other side runs to meet it, or the point ends. */
const stroke = (m: Match, chance: () => number, aim?: number): void => {
  const { court, ball, ways, next: hit } = m,
    hitter = m.players[hit.who],
    side = -hitter.side as 1 | -1,
    half = court.wide / 2,
    others = m.players.flatMap((p, k) => (p.side === side ? [k] : [])),
    fate = m.strokes > 1 && aim === undefined && chance() < ways.end ? chance() : -1;
  m.hits.push(hit);
  m.strokes += 1;
  const settles = (last: Arc, when: number) => {
    m.arcs.push(...settle(last, court, ball));
    homes(hitter, when + 1.4, ways);
    closes(m, when, chance);
  };
  if (fate >= 0 && fate < 0.4) {
    const s = Math.abs(hit.spot[0]) / 16,
      high = 0.35 + 0.4 * chance(),
      arc: Arc = {
        from: hit.at,
        to: hit.at + s,
        at: hit.spot,
        go: [side * 16, (chance() - 0.5) * 4, (high - hit.spot[2]) / s + (G * s) / 2],
        roll: false,
      },
      [, v, h] = placeOf(arc, arc.to);
    const drop: Arc = {
      from: arc.to,
      to: arc.to + 1e-3,
      at: [-side * 0.09, v, h],
      go: [-side * 0.5, arc.go[1] * 0.15, 0.2],
      roll: false,
    };
    m.arcs.push(arc);
    m.won.you += 1;
    settles(drop, arc.to);
    return;
  }
  if (fate >= 0.4 && fate < 0.65) {
    const land = side * (court.long / 2 + 0.35 + 0.7 * chance()),
      s = 1.15,
      arc: Arc = {
        from: hit.at,
        to: hit.at + s,
        at: hit.spot,
        go: [
          (land - hit.spot[0]) / s,
          ((chance() - 0.5) * half - hit.spot[1]) / s,
          (G * s) / 2 - (hit.spot[2] - ball.ball) / s,
        ],
        roll: false,
      },
      up = (G * s - arc.go[2]) * ball.bounce;
    const off: Arc = {
      from: arc.to,
      to: arc.to + 1e-3,
      at: [land, placeOf(arc, arc.to)[1], ball.ball],
      go: [arc.go[0] * ball.slide, arc.go[1] * ball.slide, up],
      roll: false,
    };
    m.arcs.push(arc);
    m.won.you += 1;
    settles(off, arc.to);
    return;
  }
  if (m.players[others[0]].you) {
    meets(m, hit, m.players[others[0]], chance);
    return;
  }
  const aimed = aim !== undefined,
    past = fate >= 0.65,
    who =
      others[
        aimed
          ? others.findIndex((k) => aim >= m.players[k].lane[0] && aim <= m.players[k].lane[1])
          : others.length > 1
            ? Math.floor(chance() * others.length)
            : 0
      ] ?? others[0],
    p = m.players[who],
    { at, t } = endOf(p),
    ready = Math.max(hit.at + ways.react, t),
    wild = past ? 1.02 : 0.8;
  let v = aimed
      ? Math.max(0.25 - half, Math.min(half - 0.25, aim))
      : p.lane[0] + (p.lane[1] - p.lane[0]) * (0.5 + wild * (chance() - 0.5)),
    deep = court.long / 2 + between(ball.deep, chance),
    found: { arcs: Arc[]; hit: Hit; from: Point } | null = null;
  const loose = ball.loft[1] * chance();
  for (let k = 0; k < 14; k += 1) {
    const how = nearest(p, at, [0, v]),
      spot: Three = [side * deep, v, p.swings[how].at[1]],
      arcs = flight(hit.spot, spot, hit.at, court, ball, loose);
    if (arcs) {
      const then = arcs[1].to,
        from = add(feet(p, how, spot), pathOf(p, how, 0)),
        time = then - begins(p, how) - ready;
      found = { arcs, hit: { at: then, who, how, spot }, from };
      if (aimed || (past ? k > 1 : gap(at, from) <= time * ways.pace * 0.66)) break;
    }
    if (aimed) {
      deep += 0.3;
      continue;
    }
    if (past) {
      v += Math.sign(v - at[1] || 1) * 0.3;
      v = Math.max(-half + 0.1, Math.min(half - 0.1, v));
    } else {
      v += (at[1] - v) * 0.25;
      deep += (Math.abs(at[0]) - deep) * 0.25;
    }
  }
  if (!found) throw new Error("no way over the net");
  m.arcs.push(...found.arcs);
  const { hit: met, from } = found,
    time = met.at - begins(p, met.how) - ready;
  if ((past || aimed) && gap(at, from) > time * ways.pace * 0.66) {
    const share = Math.min(0.8, (time * ways.pace * 0.66) / gap(at, from));
    goes(p, [at[0] + (from[0] - at[0]) * share, at[1] + (from[1] - at[1]) * share], ready, ready + time);
    m.arcs.push(...settle(found.arcs[1], court, ball));
    if (aimed) m.won.you += 1;
    homes(hitter, met.at, ways);
    closes(m, met.at, chance);
    return;
  }
  homes(hitter, met.at + ways.react, ways);
  goes(p, from, ready, ready + time);
  strikes(p, met);
  m.next = met;
};
export const advance = (m: Match, t: number, chance: () => number): void => {
  while (m.next.at <= t + 0.05) stroke(m, chance);
  if (m.waits && t > m.waits.until) {
    m.waits = null;
    m.won.they += 1;
    closes(m, t, chance);
  }
  m.arcs = m.arcs.filter((a, k) => k > m.arcs.length - 24 || a.to > t - 1);
  m.hits = m.hits.slice(-4);
  for (const p of m.players) {
    if (p.you) continue;
    const k = p.legs.findLastIndex((l) => l.from <= t - 1);
    if (k > 0) p.legs.splice(0, k);
  }
};
/** The ball in play now, or the last one where it came to rest. */
export const ballAt = (m: Match, t: number): Three | null => {
  const arc = m.arcs.findLast((a) => a.from <= t);
  return arc ? placeOf(arc, t) : null;
};
/** How many of the courts are played on at this time, from 0 to 1. */
export const share = (
  { months, hours, dark, wet }: { months: number[]; hours: number[]; dark: number; wet: number },
  month: number,
  hour: number,
  night: number,
  light: boolean,
  rain: number,
): number => {
  if (month < months[0] || month > months[1] || rain > wet || (night > dark && !light)) return 0;
  const k = Math.floor(hour) % 24,
    t = hour - Math.floor(hour);
  return hours[k] + (hours[(k + 1) % 24] - hours[k]) * t;
};

/** Somebody at the keys takes one side of the court. Whoever stood there leaves it, and the others feed the balls. */
export const joins = (m: Match, side: 1 | -1, at: Point, t: number): void => {
  const others = m.players.filter((p) => p.side !== side),
    half = m.court.wide / 2;
  m.players = [...others, { side, home: at, lane: [-half, half], swings: others[0].swings, legs: [], you: true }];
  m.arcs = m.arcs.filter((a) => a.from <= t);
  const last = m.arcs[m.arcs.length - 1];
  if (last && last.to > t) m.arcs.push(...settle(last, m.court, m.ball));
  m.turn = 0;
  m.waits = null;
  m.won = { you: 0, they: 0 };
  for (const p of others) p.legs = p.legs.filter((l) => l.from <= t);
  opens(m, Math.max(t + 0.8, ...others.map((p) => endOf(p).t + 0.7)));
};
const REACH = 1.9,
  SOON = 0.26;
/** A swing of the person at the keys: it meets the ball when that comes within reach in the next quarter of a second. Gives the moment, or null for a swing at the air. */
export const swings = (m: Match, t: number, aim: number, chance: () => number): Hit | null => {
  const who = m.players.findIndex((p) => p.you),
    you = m.players[who];
  if (!you || !m.waits) return null;
  let best: Hit | null = null,
    near = REACH;
  for (let s = t; s <= t + SOON; s += 0.02) {
    const spot = ballAt(m, s),
      far = spot ? gap([spot[0], spot[1]], you.home) : Infinity;
    if (spot && far < near && spot[0] * you.side > 0.2 && spot[2] > 0.12 && spot[2] < 2.4) {
      near = far;
      best = { at: s, who, how: (spot[1] - you.home[1]) * -you.side < 0.1 ? "forehand" : "backhand", spot };
    }
  }
  if (!best) return null;
  const { at } = best;
  m.arcs = m.arcs.filter((a) => a.from < at);
  m.arcs[m.arcs.length - 1].to = Math.min(m.arcs[m.arcs.length - 1].to, at);
  m.waits = null;
  m.next = best;
  stroke(m, chance, aim);
  return best;
};
