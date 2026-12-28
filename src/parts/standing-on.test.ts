import assert from "node:assert/strict";
import test from "node:test";
import earcut from "earcut";
import buildings from "./buildings.json" with { type: "json" };

type Point = [number, number];
type Piece = { ring: Point[]; height: number; min: number; open: boolean };

const EXCEPTIONS = ["Ottawa City Hall"];

const ringOf = (p: Record<string, unknown>): Point[] | null => {
  if (Array.isArray(p.poly)) return p.poly as Point[];
  if (Array.isArray(p.span)) {
    const [x0, x1, y0, y1] = p.span as number[];
    return [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ];
  }
  if (Array.isArray(p.uv) && typeof p.round === "number") {
    const [x, y] = p.uv as number[],
      round = p.round,
      sides = typeof p.sides === "number" ? p.sides : 24;
    return Array.from({ length: sides }, (_, k) => {
      const a = ((k + 0.5) / sides) * Math.PI * 2;
      return [x + Math.cos(a) * round, y + Math.sin(a) * round] as Point;
    });
  }
  return null;
};

const piecesOf = (row: { more?: unknown[]; parts?: Record<string, unknown> }): Piece[] =>
  [...(row.more ?? []), ...Object.values(row.parts ?? {})].flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const p = raw as Record<string, unknown>,
      ring = ringOf(p);
    if (!ring || typeof p.height !== "number") return [];
    return [
      {
        ring,
        height: p.height,
        min: typeof p.min === "number" ? p.min : 0,
        open: p.open === true,
      },
    ];
  });

const signedArea = (ring: Point[]) =>
  ring.reduce((s, p, k) => s + p[0] * ring[(k + 1) % ring.length][1] - ring[(k + 1) % ring.length][0] * p[1], 0) / 2;
const ringArea = (ring: Point[]) => Math.abs(signedArea(ring));

const trianglesOf = (ring: Point[]): Point[][] => {
  const flat = ring.flat(),
    index = earcut(flat);
  return Array.from({ length: index.length / 3 }, (_, k) =>
    [0, 1, 2].map((q) => [flat[index[k * 3 + q] * 2], flat[index[k * 3 + q] * 2 + 1]] as Point),
  );
};

const clipArea = (subject: Point[], clip: Point[]) => {
  let out = subject;
  const sign = signedArea(clip) >= 0 ? 1 : -1;
  for (let k = 0; k < clip.length && out.length; k += 1) {
    const a = clip[k],
      b = clip[(k + 1) % clip.length],
      inside = (p: Point) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * sign >= -1e-9,
      cut = (p: Point, q: Point): Point => {
        const d1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]),
          d2 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]),
          t = d1 / (d1 - d2);
        return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      },
      next: Point[] = [];
    for (let i = 0; i < out.length; i += 1) {
      const p = out[i],
        q = out[(i + 1) % out.length],
        pIn = inside(p),
        qIn = inside(q);
      if (pIn) next.push(p);
      if (pIn !== qIn) next.push(cut(p, q));
    }
    out = next;
  }
  return out.length < 3 ? 0 : ringArea(out);
};

const overlapArea = (a: Point[], b: Point[]) => {
  let sum = 0;
  for (const t of trianglesOf(a)) for (const u of trianglesOf(b)) sum += clipArea(t, u);
  return sum;
};

const supportOf = (piece: Piece, all: Piece[]) =>
  all.some(
    (other) =>
      other !== piece &&
      other.min < piece.min - 1e-6 &&
      other.height >= piece.min - 1e-6 &&
      overlapArea(piece.ring, other.ring) >= ringArea(piece.ring) / 3 - 1e-6,
  );

const failsOf = (row: { more?: unknown[]; parts?: Record<string, unknown> }) => {
  const all = piecesOf(row);
  return all.filter((p) => p.min > 3 && !p.open && !supportOf(p, all));
};

test("the exception list stays sorted", () => {
  assert.deepEqual(EXCEPTIONS, [...EXCEPTIONS].sort());
});

test("every raised piece of every building stands on another piece", () => {
  const found: string[] = [];
  for (const row of buildings) {
    if (failsOf(row).length) found.push(row.name);
  }
  found.sort();
  console.log(found.join("\n"));
  assert.deepEqual(
    found.filter((name) => !EXCEPTIONS.includes(name)),
    [],
  );
});
