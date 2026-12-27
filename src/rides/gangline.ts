/** Dogs in pairs before a sled: where the first pair runs, how far the pairs are apart, how far each runs from the line, and the tightest bend of the line in 1/m. */
export interface Team {
  first: number;
  apart: number;
  pairs: number;
  side: number;
  bend: number;
  settle: number;
}
export interface Spot {
  x: number;
  y: number;
  face: number;
}
const NOSE = 0.75,
  LEAST = 0.5,
  STEP = 0.5,
  CARE = 0.45,
  LAG = 1,
  WAYS = 6;
/** From the sled to the noses of the leaders; `share` is how far the pairs have closed up. */
export const longOf = (team: Team, share = 1): number => team.first + (team.pairs - 1) * team.apart * share + NOSE;
/** The line is an arc that starts at the sled in its direction, so the leaders turn first and the sled comes after. */
export const along = ({ x, y, face }: Spot, bend: number, far: number): Spot => {
  const turn = bend * far,
    half = turn / 2,
    chord = Math.abs(half) < 1e-4 ? far : (far * Math.sin(half)) / half;
  return { x: x + Math.cos(face + half) * chord, y: y + Math.sin(face + half) * chord, face: face + turn };
};
/** How many metres are free before a wall or water, along the line and on from its leaders as far as the sled needs to stop. */
export const room = (
  at: Spot,
  bend: number,
  team: Team,
  speed: number,
  brake: number,
  open: (x: number, y: number) => boolean,
): number => {
  const long = longOf(team),
    lead = along(at, bend, long),
    far = long + (speed * speed) / (2 * CARE * brake) + 1;
  for (let d = STEP; d <= far; d += d < long ? STEP : STEP * 2) {
    const p = d < long ? along(at, bend, d) : along(lead, 0, d - long);
    if (!open(p.x, p.y)) return d - STEP;
  }
  return Infinity;
};
/** The dogs find their own way round a wall: the bend nearest to the wished one with room for the whole line, else the one with the most room. */
export const around = (at: Spot, wished: number, team: Team, open: () => (x: number, y: number) => boolean): number => {
  const free = (bend: number): number => {
    const can = open(),
      long = longOf(team);
    for (let d = STEP; d <= long; d += STEP) {
      const p = along(at, bend, d);
      if (!can(p.x, p.y)) return d;
    }
    return Infinity;
  };
  let best = wished,
    most = free(wished);
  const ways = Array.from({ length: WAYS * 2 + 1 }, (_, k) => (k / WAYS - 1) * team.bend).sort(
    (a, b) => Math.abs(a - wished) - Math.abs(b - wished),
  );
  for (const bend of ways) {
    if (most === Infinity) break;
    const now = free(bend);
    if (now > most) {
      most = now;
      best = bend;
    }
  }
  return best;
};
/** Before a wall the pairs close up, down to half of the space between them. */
export const closed = (team: Team, free: number): number =>
  Math.max(LEAST, Math.min(1, (free - longOf(team, 0)) / (longOf(team) - longOf(team, 0))));
/** The speed from which the team still stops before the wall, 0 when there is no room left to go on. */
export const allowed = (team: Team, brake: number, free: number): number =>
  free === Infinity
    ? Infinity
    : Math.max(0, Math.sqrt(2 * CARE * brake * Math.max(0, free - longOf(team, LEAST))) - LAG);
export const dogAt = (at: Spot, bend: number, team: Team, share: number, dog: number): Spot => {
  const p = along(at, bend, team.first + Math.floor(dog / 2) * team.apart * share),
    out = (dog % 2 ? -1 : 1) * team.side;
  return { x: p.x - Math.sin(p.face) * out, y: p.y + Math.cos(p.face) * out, face: p.face };
};
/** The room each pair takes on the road, so that cars brake for the dogs and not only for the sled. */
export const pairs = (
  at: Spot,
  bend: number,
  team: Team,
  share: number,
): { x: number; y: number; dx: number; dy: number; front: number; rear: number; wide: number }[] =>
  Array.from({ length: team.pairs }, (_, k) => {
    const p = along(at, bend, team.first + k * team.apart * share);
    return {
      x: p.x,
      y: p.y,
      dx: Math.cos(p.face),
      dy: Math.sin(p.face),
      front: 1,
      rear: -0.9,
      wide: team.side * 2 + 0.6,
    };
  });
export type Doing = "stand" | "sniff" | "walk" | "run" | "lie";
const WALK = 0.35,
  RUN = 2.1,
  REST = 9,
  EACH = 2.3;
/** What a dog does after `still` seconds without moving; each lies down in its own time, and one of them sniffs first. */
export const doing = (speed: number, still: number, dog: number): Doing =>
  speed > RUN
    ? "run"
    : speed > WALK
      ? "walk"
      : still > REST + ((dog * 5) % 6) * EACH
        ? "lie"
        : dog % 3 === 1 && still > 2.5
          ? "sniff"
          : "stand";
