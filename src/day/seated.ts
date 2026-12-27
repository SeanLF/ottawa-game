/** A terrace table with a chair on either side; `face` as in the furniture's row, `seed` is its own number. */
export interface Table {
  x: number;
  y: number;
  face: number;
  seed: number;
}
export interface Seat {
  x: number;
  y: number;
  face: number;
  own: number;
}
const CHAIR = 0.6,
  ALONE = 0.3,
  own = (seed: number, turn: number): number => {
    let h = Math.imul(seed + 1, 2654435761) ^ Math.imul(turn + 7, 1597334677);
    h ^= h >>> 15;
    h = Math.imul(h, 2246822519);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
/** Who sits where when this share of the tables is taken. A taken table stays taken while the share grows, so nobody jumps from chair to chair; three in ten sit alone. */
export const seated = (tables: Iterable<Table>, share: number): Seat[] =>
  [...tables].flatMap(({ x, y, face, seed }) =>
    own(seed, Math.round(x)) >= share
      ? []
      : [1, -1].flatMap((side) => {
          const luck = own(seed, Math.round(y) + 100 * side);
          return side < 0 && luck < ALONE
            ? []
            : [
                {
                  x: x - Math.sin(face) * CHAIR * side,
                  y: y + Math.cos(face) * CHAIR * side,
                  face: face - (side * Math.PI) / 2,
                  own: Math.floor(luck * 4096),
                },
              ];
        }),
  );
