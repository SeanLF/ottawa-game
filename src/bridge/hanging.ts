export type Edge = readonly [x: number, y: number, top: number, ground: number];
export interface DeckLike {
  name: string;
  rings: readonly (readonly Edge[])[];
  roads: readonly { line: readonly (readonly [number, number, number])[] }[];
  aprons?: readonly (readonly number[])[];
  ends?: readonly (readonly unknown[])[];
}
export interface StairLike {
  at: readonly number[];
}
export interface BuildingLike {
  ring: readonly (readonly [number, number])[];
  top: number;
}
const HIGH = 1.5,
  TOUCH = 4,
  NEAR = 3,
  LEVEL = 1.5,
  RANGE = 30,
  FLAT = 0.7;
const aligned = (a: Edge, b: Edge, ux: number, uy: number): boolean => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    m = Math.hypot(ux, uy);
  return !!l && !!m && Math.abs(((b[0] - a[0]) * ux + (b[1] - a[1]) * uy) / (l * m)) > FLAT;
};
const along = (deck: DeckLike, a: Edge, b: Edge): boolean => {
  const mx = (a[0] + b[0]) / 2,
    my = (a[1] + b[1]) / 2;
  for (const road of deck.roads)
    for (let k = 1; k < road.line.length; k += 1) {
      const p = road.line[k - 1],
        q = road.line[k];
      const near = Math.hypot((p[0] + q[0]) / 2 - mx, (p[1] + q[1]) / 2 - my) < RANGE;
      if (near && aligned(a, b, q[0] - p[0], q[1] - p[1])) return true;
    }
  return false;
};
const inRing = (ring: BuildingLike["ring"], x: number, y: number): boolean => {
  let on = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i],
      [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on;
  }
  return on;
};
const byStair = (stairs: readonly StairLike[], x: number, y: number, z: number): boolean =>
  stairs.some(({ at }) => {
    const n = at.length / 4;
    return [0, n - 1].some(
      (k) => Math.hypot(at[k * 4] - x, at[k * 4 + 1] - y) < TOUCH && Math.abs(at[k * 4 + 2] - z) < LEVEL,
    );
  });
const byApron = (deck: DeckLike, x: number, y: number, z: number): boolean =>
  (deck.aprons ?? []).some((apron) =>
    [0, 4, 11].some((k) => Math.hypot(apron[k] - x, apron[k + 1] - y) < TOUCH && Math.abs(apron[k + 2] - z) < LEVEL),
  );
const byDeck = (decks: readonly DeckLike[], deck: DeckLike, x: number, y: number, z: number): boolean =>
  decks.some((other) =>
    other === deck
      ? false
      : other.rings[0].some((p) => Math.abs(p[2] - z) < LEVEL && Math.hypot(p[0] - x, p[1] - y) < NEAR),
  );
const byBuilding = (buildings: readonly BuildingLike[], x: number, y: number, z: number): boolean =>
  buildings.some((b) => inRing(b.ring, x, y) && Math.abs(b.top - z) < LEVEL);
const landed = (
  decks: readonly DeckLike[],
  deck: DeckLike,
  stairs: readonly StairLike[],
  a: Edge,
  b: Edge,
): boolean => {
  const x = (a[0] + b[0]) / 2,
    y = (a[1] + b[1]) / 2,
    z = Math.max(a[2], b[2]);
  if (Math.min(a[2] - a[3], b[2] - b[3]) <= HIGH) return true;
  return byStair(stairs, x, y, z) || byApron(deck, x, y, z) || byDeck(decks, deck, x, y, z) || byBuilding([], x, y, z);
};
const hangs = (decks: readonly DeckLike[], deck: DeckLike, stairs: readonly StairLike[], a: Edge, b: Edge): boolean =>
  Math.hypot(b[0] - a[0], b[1] - a[1]) >= 0.05 &&
  Math.max(a[2] - a[3], b[2] - b[3]) > HIGH &&
  !along(deck, a, b) &&
  !landed(decks, deck, stairs, a, b);
const edges = (ring: readonly Edge[]): [Edge, Edge][] => ring.slice(1).map((b, k) => [ring[k], b]);
export const hanging = (decks: readonly DeckLike[], stairs: readonly StairLike[]): string[] =>
  decks.flatMap((deck, index) =>
    deck.rings.flatMap((ring) =>
      edges(ring)
        .filter(([a, b]) => hangs(decks, deck, stairs, a, b))
        .map(
          ([a, b]) =>
            `${deck.name || "deck"} ${index} ${a[0]},${a[1]} ${Math.max(a[2] - a[3], b[2] - b[3]).toFixed(1)}`,
        ),
    ),
  );
