/** What people wear on Canada Day over their clothes, in metres: a cap and a tall foam hat round the middle of the skull, and a flag of Canada over the shoulders, measured from the joint of the neck. The figures of the crowd and our own people take the same shapes. */
export interface Shape {
  at: [number, number, number][];
  up: [
    number,
    number,
    number,
  ][] /** For the cap how far round the brow and how high, for the foam hat how high, for the flag its own length and height. */;
  rest: [number, number][];
  index: number[];
}
/** The joints of our people that carry them. */
export const HEAD = 8,
  BACK = 5;
/** Children have a smaller head, and everybody a flag as long as he is tall. */
export const headOf = (skull: number): number => (skull < 1.5 ? 0.82 : 1),
  sizeOf = (neck: number): number => neck / 1.55;
const X = 0.112,
  Z = 0.13,
  around = (n: number, k: number): [number, number] => {
    const a = (k / n) * Math.PI * 2;
    return [Math.sin(a), Math.cos(a)];
  };
const rings = (
  n: number,
  rows: readonly (readonly [wide: number, y: number])[],
  rest: (k: number, y: number) => [number, number],
): Shape => {
  const made: Shape = { at: [], up: [], rest: [], index: [] };
  rows.forEach(([wide, y], r) => {
    for (let k = 0; k <= n; k += 1) {
      const [s, c] = around(n, k);
      made.at.push([s * X * wide, y, c * Z * wide]);
      made.up.push([s * 0.8, r === rows.length - 1 ? 0.9 : 0.45, c * 0.8]);
      made.rest.push(rest(k > n / 2 ? k - n : k, y));
      if (r && k < n) {
        const a = (r - 1) * (n + 1) + k,
          b = a + n + 1;
        made.index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  });
  return made;
};
/** Its peak looks the way the face does. */
export const cap = (n: number): Shape => {
  const rest = (k: number, y: number): [number, number] => [(k / n) * 0.76, y],
    made = rings(
      n,
      [
        [1, 0.008],
        [0.95, 0.068],
        [0.62, 0.114],
        [0.02, 0.13],
      ],
      rest,
    ),
    from = made.at.length,
    half = Math.max(1, Math.round(n / 5));
  for (let k = -half; k <= half; k += 1) {
    const [s, c] = around(n, k);
    for (const out of [0, 1]) {
      made.at.push([s * X * (1 + out * 0.05), 0.02 - out * 0.018, c * Z + out * 0.085 * Math.cos((k / half) * 1.25)]);
      made.up.push([0, 1, 0.1]);
      made.rest.push([0.5, 0]);
    }
    if (k < half) {
      const a = from + (k + half) * 2;
      made.index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  return made;
};
export const foam = (n: number): Shape =>
  rings(
    n,
    [
      [1.55, 0.03],
      [1.02, 0.034],
      [1.12, 0.36],
      [0.02, 0.37],
    ],
    (_, y) => [0, (y - 0.034) / 0.326],
  );
/** From far off a cap is a tent of four sides; a foam hat is the same one, drawn out at its tip. */
export const tent = (n: number): Shape =>
  rings(
    n,
    [
      [1.12, 0.01],
      [0.02, 0.12],
    ],
    (_, y) => [y > 0.1 ? 1 : 0, 0],
  );
export const cape = (across: number, down: number): Shape => {
  const made: Shape = { at: [], up: [], rest: [], index: [] };
  for (let r = 0; r <= down; r += 1)
    for (let k = 0; k <= across; k += 1) {
      const u = k / across,
        v = r / down,
        s = 2 * u - 1,
        back = -(0.11 + 0.075 * Math.min(1, v / 0.15) + 0.03 * v),
        side = 0.06 - 0.12 * v;
      made.at.push([
        s * (0.19 + 0.05 * v),
        -(0.055 + 0.035 * s * s + 0.74 * v),
        back + (side - back) * s ** 2 * (1 - 0.35 * v) - 0.022 * v * Math.cos(s * 9),
      ]);
      made.up.push([s * 0.5, 0.1, -0.85]);
      made.rest.push([u, 1 - v]);
      if (r < down && k < across) {
        const a = r * (across + 1) + k,
          b = a + across + 1;
        made.index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  return made;
};
