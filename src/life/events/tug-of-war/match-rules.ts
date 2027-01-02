export const isTug = (model: string): boolean => model === "tug_rope";
export interface Match {
  phase: "ready" | "pulls" | "won";
  t: number;
  at: number;
  v: number;
  luck: number;
  his: number;
  winner: 1 | -1 | 0;
}
export const TUG = { side: 5, first: 1.7, apart: 0.95, aside: 0.2, high: 0.92, lines: 2, ready: 5, won: 7 } as const;
const STRONGER = [0.07, 0.15],
  SWAYS = 0.18,
  TAP = 0.4,
  TIRES = 1.05,
  MOST = 1.5,
  NEEDS = 0.55,
  HELPS = 0.36,
  LATE = 20,
  SOFT = 2.2;
type Chance = () => number;
export const begins = (chance: Chance): Match => ({
  phase: "ready",
  t: 0,
  at: 0,
  v: 0,
  luck: (chance() < 0.5 ? -1 : 1) * (STRONGER[0] + (STRONGER[1] - STRONGER[0]) * chance()),
  his: 0,
  winner: 0,
});
export const pulls = (m: Match): void => {
  if (m.phase === "pulls") m.his = Math.min(MOST, m.his + TAP);
};
export const next = (m: Match, side: 1 | -1 | 0, dt: number, chance: Chance): void => {
  m.t += dt;
  m.his = Math.max(0, m.his - TIRES * dt);
  if (m.phase === "ready") {
    m.at *= 1 - Math.min(1, dt * 2);
    if (m.t >= TUG.ready) Object.assign(m, { phase: "pulls", t: 0, at: 0, v: 0 });
    return;
  }
  if (m.phase === "won") {
    if (m.t >= TUG.won) Object.assign(m, begins(chance));
    return;
  }
  const wave = SWAYS * Math.sin(m.t * 1.1 + m.luck * 40) * Math.sin(m.t * 0.37 + m.luck * 90),
    longer = 1 + Math.max(0, m.t - LATE) / 10,
    want = ((side ? m.luck * 0.3 : m.luck) + side * (m.his - NEEDS) * HELPS) * longer + wave;
  m.v += (want - m.v) * Math.min(1, dt * SOFT);
  m.at += m.v * dt;
  if (Math.abs(m.at) >= TUG.lines)
    Object.assign(m, { phase: "won", t: 0, v: 0, his: 0, at: Math.sign(m.at) * TUG.lines, winner: Math.sign(m.at) });
};
export const spotOf = (side: 1 | -1, k: number, at: number): number => side * (TUG.first + TUG.apart * k) + at;
