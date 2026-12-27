export type Tint = readonly [r: number, g: number, b: number];
/** The free height for a name on a front, between the edges of its board: from a to b with the outside on the right, metres over the sea. `tint` is the colour of a board that hangs there already. */
export interface Board {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  low: number;
  high: number;
  out: number;
  tint: Tint | null;
}
type Line = readonly [ax: number, ay: number, bx: number, by: number, ...rest: unknown[]];

/** Letters keep this share of the board free above and below them. */
export const MARGIN = 0.15;
const TALLEST = 0.44,
  SIDE = 0.94,
  LEAST = 1.2,
  REACH = 3;
/** How large a name is painted, in metres, from the size of its letters in the picture. */
export const lettered = (
  long: number,
  tall: number,
  ink: { wide: number; tall: number },
): { wide: number; tall: number } => {
  const by = Math.min((tall * (1 - 2 * MARGIN)) / ink.tall, (long * SIDE) / ink.wide, TALLEST / ink.tall);
  return { wide: ink.wide * by, tall: ink.tall * by };
};
/** The board of a front that nobody read off a photograph. */
export const usual = ([ax, ay, bx, by]: Line, base: number, top: number): Board => {
  const l = Math.hypot(bx - ax, by - ay) || 1,
    ux = ((bx - ax) / l) * 0.2,
    uy = ((by - ay) / l) * 0.2,
    low = base + Math.min(Math.min(4.2, Math.max(2.5, top - 0.5)) - 1.05, 3) + 0.13;
  return { ax: ax + ux, ay: ay + uy, bx: bx - ux, by: by - uy, low, high: low + 0.62, out: 0.09, tint: null };
};
/** Gives each name the board it hangs on. Names that share a board share its length in the order of their shops; one that finds none gets null. */
export const hung = (names: readonly Line[], boards: readonly Board[]): (Board | null)[] => {
  const out: (Board | null)[] = names.map(() => null),
    on = new Map<number, { k: number; u: number }[]>();
  names.forEach(([ax, ay, bx, by], k) => {
    const x = (ax + bx) / 2,
      y = (ay + by) / 2,
      l = Math.hypot(bx - ax, by - ay) || 1;
    let best = -1,
      near = REACH,
      at = 0;
    boards.forEach((b, n) => {
      const m = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1,
        dx = (b.bx - b.ax) / m,
        dy = (b.by - b.ay) / m,
        u = (x - b.ax) * dx + (y - b.ay) * dy,
        gap = Math.max(-u, u - m, 0);
      if (
        ((bx - ax) * dx + (by - ay) * dy) / l > 0.97 &&
        Math.abs((x - b.ax) * dy - (y - b.ay) * dx) < 0.9 &&
        gap < near
      ) {
        best = n;
        near = gap;
        at = u;
      }
    });
    if (best >= 0) on.set(best, [...(on.get(best) ?? []), { k, u: at }]);
  });
  for (const [n, list] of on) {
    const b = boards[n],
      m = Math.hypot(b.bx - b.ax, b.by - b.ay),
      all = list.sort((p, q) => p.u - q.u).slice(0, Math.max(1, Math.floor(m / LEAST))),
      part = (t: number) => [b.ax + (b.bx - b.ax) * t, b.ay + (b.by - b.ay) * t] as const;
    all.forEach(({ k }, i) => {
      const [ax, ay] = part(i / all.length),
        [bx, by] = part((i + 1) / all.length);
      out[k] = { ...b, ax, ay, bx, by };
    });
  }
  return out;
};
const light = ([r, g, b]: Tint) => 0.2126 * r + 0.7152 * g + 0.0722 * b,
  CREAM: Tint = [1, 0.99, 0.95],
  DARK: Tint = [0.001, 0.001, 0.001];
/** WCAG contrast of two linear colours. */
export const contrast = (a: Tint, b: Tint): number => {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Above this a board counts as bright and its letters are dark. White on a green or red board reads better than black, although black has more contrast by numbers. */
const BRIGHT = 0.3;
/** The colour of the letters: light on every board but a bright one, and the one of the trade when that can be read. */
export const inkOn = (board: Tint, own: Tint): Tint => {
  const dark = light(board) > BRIGHT;
  return light(own) > BRIGHT !== dark && contrast(board, own) >= 4.5 ? own : dark ? DARK : CREAM;
};
