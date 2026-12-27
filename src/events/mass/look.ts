/** Our people whose plain figures make the crowd; the last two are children. */
export const BODIES = [
  "Female_Adult_01",
  "Female_Adult_05",
  "Female_Adult_09",
  "Male_Adult_01",
  "Male_Adult_05",
  "Male_Adult_10",
  "Female_Child_01",
  "Male_Child_01",
] as const;
/** Shirts of Canada Day: ten in red, three in white, three in what people have. */
export const DYES = [
  0xc4141c, 0xc4141c, 0xc4141c, 0xb81219, 0xb81219, 0xd01a22, 0xd01a22, 0xa81018, 0xc91c20, 0xbc161e, 0xeceae4,
  0xe6e4dc, 0xf0eee9, 0x2a3a5c, 0x8fa3b0, 0x3b3b3d,
] as const;
/** What the four numbers of somebody in the crowd say: 4 cm steps from `from`, centimetres over `low`, and his looks. */
export const STEP = 0.04,
  LOW = 40,
  WAYS = 64;
export interface Guest {
  /** Which way he looks, radians from the east. */ face: number;
  dye: number;
  leafed: boolean;
  flag: boolean;
  painted: boolean /** A row of `WORN`. */;
  worn: number;
}
/** What somebody wears over it: 1 a red cap, 2 a white one, 3 a tall foam hat, and perhaps a flag over the shoulders. `share`: how many of a hundred. */
export const WORN = [
  { hat: 0, cape: false, share: 38 },
  { hat: 1, cape: false, share: 30 },
  { hat: 2, cape: false, share: 9 },
  { hat: 3, cape: false, share: 5 },
  { hat: 0, cape: true, share: 8 },
  { hat: 1, cape: true, share: 8 },
  { hat: 2, cape: true, share: 2 },
] as const;
export const wornBy = (luck: number): number => {
  let left = luck * 100;
  return Math.max(
    0,
    WORN.findIndex(({ share }) => (left -= share) < 0),
  );
};
export const packed = ({ face, dye, leafed, flag, painted, worn }: Guest): number =>
  (((Math.round((face / (Math.PI * 2)) * WAYS) % WAYS) + WAYS) % WAYS) +
  WAYS * (dye + 16 * Number(leafed) + 32 * Number(flag) + 64 * Number(painted) + 128 * worn);
export const unpacked = (bits: number): Guest => {
  const look = Math.floor(bits / WAYS);
  return {
    face: ((bits % WAYS) / WAYS) * Math.PI * 2,
    dye: look % 16,
    leafed: (look >> 4) % 2 === 1,
    flag: (look >> 5) % 2 === 1,
    painted: (look >> 6) % 2 === 1,
    worn: look >> 7,
  };
};
/** How much of a crowd is there at an hour: straight between the hours of its table, nobody before the first and after the last. */
export const muchAt = (table: readonly (readonly number[])[], hour: number): number => {
  const next = table.findIndex(([h]) => h > hour);
  if (next < 1) return 0;
  const [a, from] = table[next - 1],
    [b, to] = table[next];
  return from + ((to - from) * (hour - a)) / (b - a);
};
/** He never stands inside anybody: whoever is nearer than `ROOM` stands at least `LEAST` away, on the same side, and nobody overtakes his neighbour. */
export const LEAST = 1.15,
  ROOM = 2.7;
export const aside = (x: number, y: number, from: { x: number; y: number }): [x: number, y: number] => {
  const dx = x - from.x,
    dy = y - from.y,
    far = Math.hypot(dx, dy);
  if (far >= ROOM || far < 1e-4) return [x, y];
  const to = (LEAST + far * (1 - LEAST / ROOM)) / far;
  return [from.x + dx * to, from.y + dy * to];
};
export const SPARSEST = 0.2,
  SHARES = 10;
export const shareAt = (far: number, whole: number): number =>
  Math.max(SPARSEST, Math.min(1, whole / Math.max(1, far)));
export const stepOf = (far: number, whole: number, was = 1): number => {
  const share = shareAt(far, whole) * SHARES;
  return Math.abs(share - was * SHARES) < 0.8 && share < SHARES ? was : Math.ceil(share) / SHARES;
};
