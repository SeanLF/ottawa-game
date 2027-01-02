import rules from "./rinks.json" with { type: "json" };

interface Player {
  u: number;
  v: number;
  du: number;
  dv: number;
  side: 1 | -1;
  post: number;
}
interface Puck {
  u: number;
  v: number;
  du: number;
  dv: number;
}
export interface Game {
  players: Player[];
  puck: Puck;
  long: number;
  wide: number;
}
const { speed, push, apart, shot, slow, behind, goal } = rules.game,
  EDGE = 0.9;
export const kickOff = (long: number, wide: number, many: number): Game => {
  const players = Array.from({ length: many }, (_, k): Player => {
    const side = k % 2 ? -1 : 1,
      post = Math.floor(k / 2);
    return { u: -side * (3 + post * 3), v: (post % 2 ? -1 : 1) * (1 + post) * wide * 0.1, du: 0, dv: 0, side, post };
  });
  return { players, puck: { u: 0, v: 0, du: 2, dv: 1 }, long, wide };
};
export const play = (g: Game, dt: number, chance: () => number): void => {
  const { players, puck } = g,
    L = g.long / 2 - EDGE,
    W = g.wide / 2 - EDGE,
    line = g.long / 2 - behind,
    hold = Math.exp(-slow * dt);
  puck.u += puck.du * dt;
  puck.v += puck.dv * dt;
  puck.du *= hold;
  puck.dv *= hold;
  if (Math.abs(puck.u) > L) {
    puck.u = Math.sign(puck.u) * L;
    puck.du *= -0.6;
  }
  if (Math.abs(puck.v) > W) {
    puck.v = Math.sign(puck.v) * W;
    puck.dv *= -0.6;
  }
  if (Math.abs(puck.u) > line && Math.abs(puck.u) < line + goal[2] && Math.abs(puck.v) < goal[0] / 2)
    Object.assign(puck, { u: 0, v: 0, du: (chance() - 0.5) * 3, dv: (chance() - 0.5) * 3 });
  const lead = [1, -1].map((side) =>
    players
      .filter((p) => p.side === side)
      .reduce<Player | null>(
        (a, p) => (!a || Math.hypot(p.u - puck.u, p.v - puck.v) < Math.hypot(a.u - puck.u, a.v - puck.v) ? p : a),
        null,
      ),
  );
  for (const p of players) {
    const first = lead.includes(p),
      last = p.post === 3,
      tu = first
        ? puck.u + puck.du * 0.3
        : last
          ? -p.side * (line - 1)
          : Math.max(-L, Math.min(L, puck.u * 0.65 - p.side * (2 + p.post * 2.5))),
      tv = first
        ? puck.v + puck.dv * 0.3
        : last
          ? puck.v * 0.2
          : Math.max(-W, Math.min(W, (p.post % 2 ? -1 : 1) * g.wide * 0.24 + puck.v * 0.3));
    let au = tu - p.u,
      av = tv - p.v;
    const far = Math.hypot(au, av) || 1,
      want = Math.min(first ? speed : speed * 0.7, far * 1.6);
    au = (au / far) * want;
    av = (av / far) * want;
    for (const o of players) {
      const eu = p.u - o.u,
        ev = p.v - o.v,
        d = Math.hypot(eu, ev);
      if (o !== p && d < apart) {
        const s = ((apart - d) / (d || 0.1)) * 3;
        au += (eu || 0.05) * s;
        av += ev * s;
      }
    }
    const cu = au - p.du,
      cv = av - p.dv,
      c = Math.hypot(cu, cv) || 1,
      most = Math.min(c, push * dt);
    p.du += (cu / c) * most;
    p.dv += (cv / c) * most;
    p.u = Math.max(-L, Math.min(L, p.u + p.du * dt));
    p.v = Math.max(-W, Math.min(W, p.v + p.dv * dt));
    if (first && Math.hypot(p.u - puck.u, p.v - puck.v) < 0.8) {
      const hit = shot[0] + (shot[1] - shot[0]) * chance(),
        at = Math.atan2(-puck.v * 0.6, p.side * (line - puck.u * p.side)) + (chance() - 0.5) * 1.2,
        near = chance() < 0.75 ? 0.45 : 1;
      puck.du = Math.cos(at) * hit * near;
      puck.dv = Math.sin(at) * hit * near;
    }
  }
};
