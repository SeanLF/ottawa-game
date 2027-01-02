export const GAITS = ["stand", "walk", "trot", "gallop"] as const;
export type Gait = (typeof GAITS)[number];
export interface Pace {
  now: Gait;
  was: Gait;
  mix: number;
  stride: number;
}
const UP = [0.12, 2.3, 6],
  DOWN = [0.06, 1.8, 5],
  BLEND = 0.32;
export const still = (): Pace => ({ now: "stand", was: "stand", mix: 1, stride: 0 });
export const gait = (now: Gait, speed: number): Gait => {
  const k = GAITS.indexOf(now),
    v = Math.abs(speed);
  if (k < 3 && v > UP[k]) return GAITS[k + 1];
  return k > 0 && v < DOWN[k - 1] ? GAITS[k - 1] : now;
};
export const pace = (p: Pace, speed: number, dt: number, long: Record<Gait, number>, blend = BLEND): void => {
  p.mix = Math.min(1, p.mix + dt / blend);
  const next = p.mix < 1 ? p.now : gait(p.now, speed);
  if (next !== p.now) {
    p.was = p.now;
    p.now = next;
    p.mix = 0;
  }
  const a = long[p.was] || long[p.now],
    b = long[p.now] || long[p.was],
    one = a + (b - a) * p.mix;
  if (one) p.stride = (((p.stride + (speed * dt) / one) % 1) + 1) % 1;
};
