export interface Shore {
  deck: (x: number, y: number) => number | null;
  at?: (x: number, y: number) => { wet?: (x: number, y: number) => number | null } | undefined;
}
export interface Land extends Shore {
  height: (x: number, y: number) => number | null;
  low?: (
    x: number,
    y: number,
  ) => number | null /** The step of a stair that winds over itself, under feet at this height. */;
  on?: (x: number, y: number, z: number) => number | null;
}
const HEAD = 2.4,
  STEEP = 0.08,
  DIP = 1,
  LEVEL = 1.6,
  PACE = 0.13,
  AHEAD = [2, 4, 6, 8, 10];
const wet = (land: Shore, x: number, y: number): boolean => (land.at?.(x, y)?.wet?.(x, y) ?? null) !== null;
export const dry = (land: Shore, x: number, y: number): boolean => !wet(land, x, y) || land.deck(x, y) !== null;
const tread = (land: Land, x: number, y: number, z: number): number | null => {
  const low = land.low?.(x, y) ?? null;
  if (low !== null && z < low + HEAD) return low;
  const ground = land.height(x, y),
    deck = land.deck(x, y);
  return deck !== null && (ground === null || z > deck - HEAD || wet(land, x, y)) ? deck : ground;
};
/** What is under feet at this height. */
export const feet = (land: Land, x: number, y: number, z: number): number | null =>
  land.on?.(x, y, z) ?? tread(land, x, y, z);
export const footfall = (
  land: Land,
  { x, y, z, face }: { x: number; y: number; z: number; face: number },
): number | null => {
  const step = land.on?.(x, y, z) ?? null;
  if (step !== null) return step;
  const here = tread(land, x, y, z);
  if (here === null || z - here < STEEP) return here;
  let low = here;
  for (const d of AHEAD) {
    const next = tread(land, x + Math.cos(face) * d, y + Math.sin(face) * d, z);
    if (next === null) break;
    if (low < z - DIP && Math.abs(next - z) < LEVEL) return z + ((next - z) * PACE) / d;
    low = Math.min(low, next);
  }
  return here;
};
