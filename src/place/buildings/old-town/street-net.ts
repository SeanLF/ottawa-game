import { type Kerb, kerbs } from "../../ground/roads/road-network.ts";
import ohm from "./bake-historic-rail.json" with { type: "json" };
import { quayside } from "./canal-dock.ts";
import { bygone } from "./old-town-state.ts";
import { bridges } from "./quay.ts";
import { BED, lines as tracks } from "./railway-layout.ts";
import { alongside, SLANT } from "./shunting-yard.ts";
import more from "./streets.json" with { type: "json" };
import { inTown } from "./town-limits.ts";

interface Street {
  name: string;
  half: number;
  line: number[];
}
export type Strip = readonly [ax: number, ay: number, bx: number, by: number, half: number];
type Test = (x: number, y: number, dx: number, dy: number) => Found | null;
interface Found {
  name: string;
  off: number;
}
export interface Net {
  near: (x: number, y: number) => Kerb | null;
  streets: Street[];
  kept: Strip[];
  gone: Strip[];
  lost: Strip[];
  stood: (line: readonly number[]) => boolean;
}
const CELL = 64,
  PACE = 8,
  SAME = 14,
  OVER = 4,
  ALONG = 0.8,
  BESIDE = 22,
  HALF = more.half,
  ENDS = 6,
  near = alongside(
    tracks.map((t) => t.map(({ x, y }): [number, number] => [x, y])),
    BESIDE,
  );
const strips = (line: readonly number[], half: number): Strip[] => {
  const out: Strip[] = [];
  for (let k = 2; k < line.length; k += 2) out.push([line[k - 2], line[k - 1], line[k], line[k + 1], half]);
  return out;
};
const beside = (lines: readonly { name: string; line: readonly number[] }[], most: number): Test => {
  const cells = new Map<string, { name: string; s: Strip }[]>();
  for (const { name, line } of lines)
    for (const s of strips(line, 0))
      for (
        let i = Math.floor((Math.min(s[0], s[2]) - most) / CELL);
        i <= Math.floor((Math.max(s[0], s[2]) + most) / CELL);
        i += 1
      )
        for (
          let j = Math.floor((Math.min(s[1], s[3]) - most) / CELL);
          j <= Math.floor((Math.max(s[1], s[3]) + most) / CELL);
          j += 1
        ) {
          const at = `${i},${j}`,
            had = cells.get(at);
          if (had) had.push({ name, s });
          else cells.set(at, [{ name, s }]);
        }
  return (x, y, dx, dy) => {
    let best: Found | null = null;
    for (const {
      name,
      s: [ax, ay, bx, by],
    } of cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []) {
      const ex = bx - ax,
        ey = by - ay,
        l = Math.hypot(ex, ey) || 1,
        t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (l * l))),
        off = Math.hypot(ax + ex * t - x, ay + ey * t - y);
      if (off < (best?.off ?? most) && Math.abs(ex * dx + ey * dy) / l > ALONG) best = { name, off };
    }
    return best;
  };
};
const parted = (line: readonly number[], test: Test): { line: number[]; found: Found | null }[] => {
  const bits: { a: [number, number]; b: [number, number]; of: number; found: Found | null }[] = [];
  for (const [of, [ax, ay, bx, by]] of strips(line, 0).entries()) {
    const l = Math.hypot(bx - ax, by - ay),
      n = Math.max(1, Math.round(l / PACE));
    if (l)
      for (let k = 0; k < n; k += 1) {
        const at = (t: number): [number, number] => [ax + (bx - ax) * t, ay + (by - ay) * t],
          [x, y] = at((k + 0.5) / n);
        bits.push({ a: at(k / n), b: at((k + 1) / n), of, found: test(x, y, (bx - ax) / l, (by - ay) / l) });
      }
  }
  const sure = bits.map((b, k) => {
      const [p, q] = [bits[k - 1], bits[k + 1]];
      return p && q && !p.found === !q.found ? (p.found && !b.found ? p.found : !p.found ? null : b.found) : b.found;
    }),
    out: { line: number[]; found: Found | null }[] = [];
  bits.forEach(({ a, b, of }, k) => {
    const last = out[out.length - 1];
    if (last && !last.found === !sure[k]) {
      if (bits[k - 1].of === of) last.line.splice(-2, 2, ...b);
      else last.line.push(...b);
      last.found ??= sure[k];
    } else out.push({ line: [...a, ...b], found: sure[k] });
  });
  return out;
};
const long = (line: readonly number[]): number =>
  strips(line, 0).reduce((s, [ax, ay, bx, by]) => s + Math.hypot(bx - ax, by - ay), 0);
const offRails = (line: readonly number[], half: number, then: Test): { line: number[]; found: boolean }[] => {
  const bits = parted(line, (x, y, dx, dy) => {
      const off = near(x, y, dx, dy);
      return off < half + BED || (off < BESIDE && then(x, y, dx, dy)) ? { name: "", off } : null;
    }).map((b) => ({ line: b.line, found: b.found !== null && long(b.line) >= SLANT })),
    on = bits.some((b) => b.found);
  return bits
    .map((b) => ({ ...b, found: b.found || (on && long(b.line) < SLANT) }))
    .reduce<{ line: number[]; found: boolean }[]>((out, b) => {
      const last = out[out.length - 1];
      if (last?.found === b.found) last.line.push(...b.line.slice(2));
      else out.push(b);
      return out;
    }, []);
};
const ashore = (line: readonly number[]): { line: number[]; found: boolean }[] =>
  parted(line, (x, y) => (quayside(x, y, ENDS) ? { name: "", off: 0 } : null)).map((b) => ({
    line: b.line,
    found: b.found !== null,
  }));
export const netOf = (ways: readonly (readonly number[])[]): Net => {
  if (bygone.net) return bygone.net;
  const then = [
      ...ohm.streets.filter((s) => !s.bridge),
      ...more.streets.map((s) => ({ ...s, main: false, narrow: false })),
    ],
    wasThere = beside(then, SAME),
    streets: Street[] = [],
    gone: Strip[] = [],
    lost: Strip[] = [],
    kept: Strip[] = [],
    still: { name: string; line: number[] }[] = [];
  const within = (line: readonly number[]): boolean => {
    const k = Math.floor(line.length / 4) * 2;
    return inTown((line[k - 2] + line[k]) / 2, (line[k - 1] + line[k + 1]) / 2);
  };
  for (const [, , forth, back, wide, , rank, , , ...at] of ways) {
    if (rank < 0) continue;
    const half = ((forth + back) * wide) / 2;
    for (const part of ashore(at).flatMap((b) => (b.found ? [b] : offRails(b.line, half, wasThere))))
      if (part.found) gone.push(...strips(part.line, half));
      else
        for (const { line, found } of parted(part.line, wasThere))
          if (found || !within(line)) {
            still.push({ name: found?.name ?? "", line });
            kept.push(...strips(line, half));
            streets.push({ name: found?.name ?? "", half, line });
          } else gone.push(...strips(line, half));
  }
  const isThere = beside(still, SAME),
    over = beside(bridges, OVER),
    stoodAt: Test = (...at) => wasThere(...at) ?? over(...at);
  for (const { name, main, narrow, line } of then) {
    const half = main ? HALF.main : narrow ? HALF.narrow : HALF.plain;
    for (const bit of ashore(line)
      .filter((b) => !b.found)
      .flatMap((b) => parted(b.line, isThere)))
      if (!bit.found && within(bit.line)) {
        streets.push({ name, half, line: bit.line });
        lost.push(...strips(bit.line, half));
      }
  }
  bygone.net = {
    near: kerbs([...streets, ...bridges].map(({ half, line }) => [0, 0, 1, 1, half, 0, 1, 0, 0, ...line])),
    streets,
    kept,
    gone,
    lost,
    stood: (line) =>
      !offRails(line, HALF.plain, wasThere).some((p) => p.found) &&
      (!within(line) ||
        parted(line, stoodAt).reduce((s, { line: { length }, found }) => s + (found ? length : -length), 0) >= 0),
  };
  return bygone.net;
};
