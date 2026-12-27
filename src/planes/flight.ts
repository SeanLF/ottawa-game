/** What was heard of one plane: metres east, north and above the sea (null on the ground), metres per second, radians per second, the clock in seconds. */
export interface Report {
  id: number;
  kind: number;
  x: number;
  y: number;
  z: number | null;
  vx: number;
  vy: number;
  climb: number;
  turn: number;
  at: number;
}
export interface Place {
  x: number;
  y: number;
  z: number | null;
  vx: number;
  vy: number;
}
export interface Track {
  last: Report;
  floor: number;
  shift: [number, number, number];
  since: number;
}
export type Row = [
  id: number,
  kind: number,
  x: number,
  y: number,
  z: number | null,
  vx: number,
  vy: number,
  climb: number,
  turn: number,
  age: number,
];

const TURNS = 20,
  CLIMBS = 60,
  BRAKE = 1.6,
  TAXI = 8,
  GLIDE = 12,
  LOST = 75,
  WILD = 3000;
/** Where a plane is by its last speed, turn and climb. One that comes down to the ground rolls out and brakes. */
export const ahead = (r: Report, now: number, floor: number): Place => {
  const all = Math.max(0, now - r.at),
    v = Math.hypot(r.vx, r.vy),
    down = r.z === null ? Infinity : r.climb < 0 ? (r.z - floor) / -r.climb : Infinity,
    rolling = Math.max(0, all - Math.max(0, down)),
    stops = Math.max(0, (v - TAXI) / BRAKE),
    braked = Math.min(rolling, stops);
  const far =
      all -
      rolling +
      (rolling
        ? (v * braked - (BRAKE * braked * braked) / 2 + Math.min(v, TAXI) * (rolling - braked)) / Math.max(v, 0.01)
        : 0),
    slow = rolling ? Math.max(Math.min(v, TAXI), v - BRAKE * rolling) / Math.max(v, 0.01) : 1;
  const w = Math.abs(r.turn) > 0.002 ? r.turn : 0,
    bent = Math.min(far, TURNS),
    angle = w * bent,
    c = Math.cos(angle),
    s = Math.sin(angle),
    vx = r.vx * c - r.vy * s,
    vy = r.vx * s + r.vy * c;
  const dx = w ? (r.vx * s - r.vy * (1 - c)) / w : r.vx * bent,
    dy = w ? (r.vx * (1 - c) + r.vy * s) / w : r.vy * bent,
    z = r.z === null ? null : Math.max(floor, r.z + r.climb * Math.min(all, CLIMBS));
  return {
    x: r.x + dx + vx * (far - bent),
    y: r.y + dy + vy * (far - bent),
    z: rolling ? null : z,
    vx: vx * slow,
    vy: vy * slow,
  };
};
/** The place shown: the forecast, plus what is left of the gap to the place shown before the last news. */
export const where = (t: Track, now: number): Place => {
  const p = ahead(t.last, now, t.floor),
    k = Math.min(1, Math.max(0, (now - t.since) / GLIDE)),
    left = 1 - k * k * (3 - 2 * k),
    z = p.z ?? t.floor,
    up = z + t.shift[2] * left;
  return {
    ...p,
    x: p.x + t.shift[0] * left,
    y: p.y + t.shift[1] * left,
    z: p.z === null && up - t.floor < 0.5 ? null : up,
  };
};
export const hear = (old: Track | undefined, last: Report, now: number, floor: number): Track => {
  if (old && old.last.at >= last.at) return old;
  const fresh: Track = { last, floor, shift: [0, 0, 0], since: now };
  if (!old) return fresh;
  const was = where(old, now),
    is = ahead(last, now, floor),
    shift: Track["shift"] = [was.x - is.x, was.y - is.y, (was.z ?? floor) - (is.z ?? floor)];
  return Math.hypot(shift[0], shift[1]) > WILD ? fresh : { ...fresh, shift };
};
export const lost = (t: Track, now: number): boolean => now - t.last.at > LOST;
export const report = ([id, kind, x, y, z, vx, vy, climb, turn, age]: Row, at: number): Report => ({
  id,
  kind,
  x,
  y,
  z,
  vx,
  vy,
  climb,
  turn,
  at: at - age,
});
