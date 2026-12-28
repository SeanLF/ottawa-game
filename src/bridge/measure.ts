type Ring = readonly (readonly number[])[];

const NUDGE = 0.3;

interface Side {
  ax: number;
  ay: number;
  tx: number;
  ty: number;
  long: number;
  from: number;
}

export const sides = (rings: readonly Ring[]): Side[] =>
  rings.flatMap((ring) => {
    let from = 0;
    return ring.slice(1).flatMap(([bx, by], k) => {
      const [ax, ay] = ring[k],
        long = Math.hypot(bx - ax, by - ay),
        side = { ax, ay, tx: (bx - ax) / long, ty: (by - ay) / long, long, from };
      from += long;
      return long > 0.01 ? [side] : [];
    });
  });

const nearest = (list: readonly Side[], x: number, y: number): Side | null => {
  let best: Side | null = null,
    least = Infinity;
  for (const side of list) {
    const px = x - side.ax,
      py = y - side.ay,
      t = Math.max(0, Math.min(side.long, px * side.tx + py * side.ty)),
      far = Math.hypot(px - side.tx * t, py - side.ty * t);
    if (far < least) {
      least = far;
      best = side;
    }
  }
  return best;
};

export const measured = (list: readonly Side[], corners: readonly (readonly number[])[]): number[] => {
  const [ex, ey] = corners.reduce((low, c) => (c[2] < low[2] ? c : low)),
    mx = (corners[0][0] + corners[1][0] + corners[2][0]) / 3,
    my = (corners[0][1] + corners[1][1] + corners[2][1]) / 3,
    side = nearest(list, ex + (mx - ex) * NUDGE, ey + (my - ey) * NUDGE);
  return corners.map(([x, y]) => (side ? side.from + (x - side.ax) * side.tx + (y - side.ay) * side.ty : x));
};
