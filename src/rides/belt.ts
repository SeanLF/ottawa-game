export interface Loop {
  length: number;
  at: (s: number) => { x: number; y: number; turn: number };
}
/** A belt round wheels, given as x, y and radius in the order it runs: straight between them and round along them. `turn` is its direction in radians. */
export const loop = (wheels: readonly (readonly [x: number, y: number, r: number])[]): Loop => {
  const n = wheels.length,
    runs: { x: number; y: number; a: number; long: number; r: number; round: boolean }[] = [],
    ways = wheels.map(([x, y, r], k) => {
      const [bx, by, br] = wheels[(k + 1) % n],
        far = Math.hypot(bx - x, by - y);
      return Math.atan2(by - y, bx - x) + Math.asin((br - r) / far);
    });
  wheels.forEach(([x, y, r], k) => {
    const before = ways[(k + n - 1) % n],
      way = ways[k],
      turned = (((before - way) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
      [bx, by, br] = wheels[(k + 1) % n],
      far = Math.hypot(bx - x, by - y);
    runs.push(
      { x, y, a: before, long: turned * r, r, round: true },
      {
        x: x - Math.sin(way) * r,
        y: y + Math.cos(way) * r,
        a: way,
        long: Math.sqrt(far * far - (br - r) ** 2),
        r: 0,
        round: false,
      },
    );
  });
  const length = runs.reduce((sum, r) => sum + r.long, 0);
  return {
    length,
    at: (s) => {
      let left = ((s % length) + length) % length;
      for (const run of runs) {
        if (left <= run.long) {
          if (!run.round) return { x: run.x + Math.cos(run.a) * left, y: run.y + Math.sin(run.a) * left, turn: run.a };
          const a = run.a - left / run.r;
          return { x: run.x - Math.sin(a) * run.r, y: run.y + Math.cos(a) * run.r, turn: a };
        }
        left -= run.long;
      }
      const { x, y, a } = runs[0];
      return { x, y, turn: a };
    },
  };
};
