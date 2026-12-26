import table from "./tricks.json" with { type: "json" };

/** One trick. `starts`: with his wheels on the ground or in a hop. `way`: where the stick goes with the hop, or null for the hop alone. A `take` is played as it was keyed, a `deck` turns under him, and what he `holds` stays up for as long as the button is down. */
export interface Trick { id: string; says: string; rides: string[]; starts: "ground" | "air"; way: number[] | null; speed: number[]; seconds: number; points: number; take?: string; deck?: { roll?: number; yaw?: number; drops?: number }; /** How far he draws up his feet, in metres. */ tucks?: number; holds?: { pitch: number; rises: number; sinks: number; over: number } }
export interface Doing { row: Trick; t: number; /** How far his front is up, in degrees. */ pitch: number; /** Since when he has let go. */ let: number | null }
export interface Now { ride: string; speed: number; /** Off the ground. */ air: boolean; /** The hop button is down. */ hop: boolean; way: readonly [aside: number, along: number] }
/** What the drawers need: how far the ride is tipped, what its deck does, how far he draws up his legs, and which take is on. */
export interface Turned { id: string; pitch: number; roll: number; yaw: number; drops: number; tucks: number; take: { name: string; t: number; seconds: number } | null }
export const tricks = table.rows as readonly Trick[];
const { way: PUSHED, late, caught, /** A key that is held counts as held only so long after it went down. */ tells } = table, HALF = Math.PI / 180, axles = table.axle as Partial<Record<string, number[]>>;
const smooth = (k: number): number => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
const fits = (row: Trick, [x, y]: Now["way"]): boolean => (row.way ? Math.hypot(x, y) > PUSHED && (x * row.way[0] + y * row.way[1]) / Math.hypot(x, y) > 0.8 : Math.hypot(x, y) <= PUSHED);
/** What he begins now, or null. `since` is how long he has been in the air: a flip has to begin early in the hop. */
export const begins = ({ ride, speed, air, hop, way }: Now, since: number, rows = tricks): Trick | null => rows.find((r) => r.rides.includes(ride) && speed >= r.speed[0] && speed <= r.speed[1] && (r.starts === "air" ? air && since < late : !air && hop) && fits(r, way)) ?? null;
export const begun = (row: Trick): Doing => ({ row, t: 0, pitch: 0, let: null });
/** A moment later: still at it, done, or he falls. In the air it has to be round before the ground comes; on one wheel he has to let go before he is over. */
export const goes = (d: Doing, now: Now, dt: number): { doing: Doing; end: "landed" | "missed" | null } => {
  const { row } = d, t = d.t + dt;
  if (row.holds) {
    const { pitch, rises, sinks, over } = row.holds, gone = d.let ?? ((now.hop || t < tells) && now.speed >= row.speed[0] ? null : t), tires = smooth((t - row.seconds * 0.7) / (row.seconds * 0.3));
    const up = gone === null ? smooth(t / rises) * pitch + tires * (over - pitch) + Math.sin(t * 5.3) * 1.6 * smooth(t / rises) : Math.max(0, d.pitch - (pitch / sinks) * dt);
    return { doing: { row, t, pitch: up, let: gone }, end: gone === null ? (up >= over - 0.5 ? "missed" : null) : up <= 0 ? "landed" : null };
  }
  const left = 1 - t / row.seconds;
  if (row.starts === "air" && !now.air && t > dt) return { doing: { ...d, t }, end: left > caught ? "missed" : "landed" };
  return { doing: { ...d, t }, end: left <= 0 ? "landed" : null };
};
export const turned = ({ row, t, pitch }: Doing): Turned => {
  const k = Math.min(1, t / row.seconds), hump = Math.sin(Math.PI * k), round = smooth(k);
  return { id: row.id, pitch: pitch * HALF, roll: (row.deck?.roll ?? 0) * round * HALF, yaw: (row.deck?.yaw ?? 0) * round * HALF, drops: (row.deck?.drops ?? 0) * hump, tucks: (row.tucks ?? 0) * hump, take: row.take ? { name: row.take, t, seconds: row.seconds } : null };
};
/** How far the middle of a ride moves ahead and up when its front goes up by so much and its back wheel stays where it is. */
export const tipped = (ride: string, pitch: number): { ahead: number; up: number } => {
  const [far, high] = axles[ride] ?? [0.5, 0.35], c = Math.cos(pitch), s = Math.sin(pitch);
  return { ahead: far * (c - 1) + high * s, up: far * s + high * (1 - c) };
};
