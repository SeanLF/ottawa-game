export interface Loose {
  kind: number;
  x: number;
  y: number;
  z: number;
  face: number;
  bolts?: { since: number; way: number };
  home?: {
    x: number;
    y: number;
  };
  idles?: { until: number; way: number | null };
}
const LASTS = 9,
  PACE = 10.5,
  TURNS = 3.2,
  TRIES = [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.6, -2.6],
  LOOKS = 4;
export const bolt = (b: Loose, t: number, dt: number, open: (x: number, y: number) => boolean): boolean => {
  if (!b.bolts || t - b.bolts.since > LASTS) {
    b.bolts = undefined;
    return false;
  }
  const { way } = b.bolts,
    go = TRIES.find(
      (q) =>
        open(b.x + Math.cos(way + q) * LOOKS, b.y + Math.sin(way + q) * LOOKS) &&
        open(b.x + Math.cos(way + q) * 1.5, b.y + Math.sin(way + q) * 1.5),
    );
  if (go === undefined) {
    b.bolts.way += Math.PI / 2;
    return true;
  }
  const off = Math.atan2(Math.sin(way + go - b.face), Math.cos(way + go - b.face)),
    pace = PACE * Math.min(1, 0.25 + (t - b.bolts.since) * 1.2) * (Math.abs(off) > 1 ? 0.3 : 1),
    x = b.x + Math.cos(b.face) * pace * dt,
    y = b.y + Math.sin(b.face) * pace * dt;
  b.face += Math.max(-TURNS * dt, Math.min(TURNS * dt, off));
  if (open(x, y)) {
    b.x = x;
    b.y = y;
  }
  return true;
};
export const bulk = (b: Loose): { x: number; y: number; z: number; r: number; moving: true }[] =>
  b.home
    ? [-0.7, 0.7].map((d) => ({
        x: b.x + Math.cos(b.face) * d,
        y: b.y + Math.sin(b.face) * d,
        z: b.z,
        r: 0.45,
        moving: true,
      }))
    : [];
const ROAM = 4.5,
  STEPS = [1.5, 3.5],
  RESTS = [9, 24];
export const AMBLES = 0.9;
export const grazes = (
  b: Loose,
  t: number,
  dt: number,
  open: (x: number, y: number) => boolean,
  luck: () => number,
): boolean => {
  if (!b.home) return false;
  if (Math.hypot(b.x - b.home.x, b.y - b.home.y) > ROAM * 1.5) b.home = { x: b.x, y: b.y };
  if (!b.idles || t > b.idles.until) {
    const away = Math.hypot(b.x - b.home.x, b.y - b.home.y),
      walks = b.idles?.way === null,
      [least, most] = walks ? STEPS : RESTS;
    b.idles = {
      until: t + least + luck() * (most - least),
      way: !walks ? null : away > ROAM * 0.6 ? Math.atan2(b.home.y - b.y, b.home.x - b.x) : b.face + (luck() - 0.5) * 3,
    };
  }
  const { way } = b.idles;
  if (way === null) return false;
  const off = Math.atan2(Math.sin(way - b.face), Math.cos(way - b.face)),
    x = b.x + Math.cos(b.face) * AMBLES * dt,
    y = b.y + Math.sin(b.face) * AMBLES * dt;
  b.face += Math.max(-dt, Math.min(dt, off));
  if (
    !open(b.x + Math.cos(b.face) * 1.6, b.y + Math.sin(b.face) * 1.6) ||
    Math.hypot(x - b.home.x, y - b.home.y) > ROAM
  ) {
    b.idles = { until: t + RESTS[0], way: null };
    return false;
  }
  b.x = x;
  b.y = y;
  return true;
};
