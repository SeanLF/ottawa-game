import { CylinderGeometry, IcosahedronGeometry, Vector3 } from "three";
import type { Heap, Section, ShellSpec, Side, VehicleSpec } from "./coachwork.ts";
import { box, cast, heap, KIND, list, PART, put } from "./coachwork.ts";

const BLACK = "#0d0e10",
  MASK = "#101215",
  GREY = "#4a4f54",
  FOLD = "#24272b",
  LAMP = "#e8edf2",
  GREEN = ["#3d6b2c", "#567f34", "#2f5a2a"];
const HALF = [
    [1.24, 0.28],
    [1.305, 0.36],
    [1.315, 0.62],
    [1.315, 0.8],
    [1.315, 1.1],
    [1.315, 2.42],
    [1.3, 2.62],
    [1.24, 2.84],
    [1.1, 3.06],
    [0.86, 3.22],
    [0.45, 3.3],
    [0, 3.32],
  ],
  COARSE = [0, 1, 4, 5, 7, 9, 11],
  WIDE = 1.315,
  SILL = 0.36,
  HEAD = 2.42,
  BELT = 1.1;
const NOSE = [
    [0.28, 0.24],
    [0.36, 0.1],
    [0.62, 0],
    [0.9, 0],
    [1.1, 0.06],
    [2.72, 1.02],
    [3.06, 1.5],
    [3.22, 1.95],
    [3.3, 2.5],
    [3.32, 3],
  ],
  DEEP = 3,
  GAP = 0.2,
  TIP = 3;
const reading = (rows: number[][], y: number): number => {
    const k = Math.max(
        1,
        rows.findIndex(([v]) => v >= y - 1e-9),
      ),
      [a, p] = rows[k - 1],
      [b, q] = rows[k];
    return p + (q - p) * Math.max(0, Math.min(1, (y - a) / (b - a)));
  },
  width = (y: number): number =>
    reading(
      HALF.map(([x, v]) => [v, x]),
      y,
    );
const ring = (fine: boolean): Side[] => {
  const left = fine ? HALF : COARSE.map((k) => HALF[k]),
    all: number[][] = [
      ...left,
      ...left
        .slice(0, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ];
  return all.map(([x, y], k) => {
    const a = all[Math.max(0, k - 1)],
      b = all[Math.min(all.length - 1, k + 1)],
      n = new Vector3(b[1] - a[1], a[0] - b[0], 0).normalize();
    return { x, y, n: y > 0.6 && y < 2.45 ? [Math.sign(x), 0, 0] : n.toArray() };
  });
};
const plate = (h: Heap, z: number, way: number) => {
  const all = HALF.filter((_, k) => COARSE.includes(k));
  for (let k = 1; k < all.length; k += 1) {
    const [a, p] = all[k - 1],
      [b, q] = all[k],
      c = [
        [-a, p, z],
        [a, p, z],
        [b, q, z],
        [-b, q, z],
      ];
    h.quad(way > 0 ? c : c.reverse(), [0, 0, way], FOLD, KIND.plain);
  }
};
const vehicle = ({ name, paint, BODY, REST, front, middle, green }: VehicleSpec): Record<string, Section> => {
  const shell = (h: Heap, { front, back, doors, panes, red }: ShellSpec, fine: boolean) => {
    const sides = ring(fine),
      at = [
        ...new Set<number>([
          front,
          back,
          ...(red < front ? [red] : []),
          ...doors.flatMap(([z, w]) => [z + w / 2, z - w / 2]),
          ...panes.flat(),
        ]),
      ]
        .filter((z) => z <= front && z >= back)
        .sort((a, b) => b - a);
    for (let k = 1; k < sides.length; k += 1) {
      const p = sides[k - 1],
        q = sides[k],
        low = Math.min(p.y, q.y),
        top = Math.max(p.y, q.y),
        cuts =
          low >= SILL - 1e-6 && top <= HEAD + 1e-6 ? at : [front, ...(red < front && red > back ? [red] : []), back];
      for (let i = 1; i < cuts.length; i += 1) {
        const hi = cuts[i - 1],
          lo = cuts[i],
          mid = (hi + lo) / 2;
        if (low >= SILL - 1e-6 && top <= HEAD + 1e-6 && doors.some(([z, w]) => Math.abs(mid - z) < w / 2)) continue;
        const band = low >= BELT - 1e-6 && top <= HEAD + 1e-6,
          pane = band && panes.some(([a, b]) => mid < a && mid > b),
          cab = mid > red;
        h.quad(
          [
            [p.x, p.y, hi],
            [p.x, p.y, lo],
            [q.x, q.y, lo],
            [q.x, q.y, hi],
          ],
          [p.n, p.n, q.n, q.n],
          band
            ? MASK
            : top <= SILL + 1e-6
              ? BLACK
              : top <= BELT + 1e-6
                ? cab
                  ? paint.nose
                  : paint.low[k % paint.low.length]
                : low >= 2.8
                  ? paint.roof
                  : cab
                    ? paint.nose
                    : paint.high,
          pane ? KIND.glass : KIND.plain,
        );
      }
    }
    h.quad(
      [
        [-1.24, 0.28, back],
        [1.24, 0.28, back],
        [1.24, 0.28, front],
        [-1.24, 0.28, front],
      ],
      [0, -1, 0],
      BLACK,
      KIND.plain,
    );
  };
  const turnOf = (d: number) => (d * Math.PI) / 180,
    both = (l: number[]): number[] => [...l.map((a) => -a), ...[...l].reverse()];
  const bow = (a: number, y: number): number[] => {
    const w = width(y),
      s = Math.sin(a),
      long = DEEP - reading(NOSE, y);
    return [-w * Math.sign(s) * Math.abs(s) ** 0.7, y, TIP - DEEP + long * Math.max(0, Math.cos(a)) ** 0.55];
  };
  const across = (a: number, y: number): number[] => {
    const e = 0.02,
      p = new Vector3().fromArray(bow(a - e, y)),
      q = new Vector3().fromArray(bow(a + e, y)),
      u = new Vector3().fromArray(bow(a, Math.max(0.28, y - e))),
      v = new Vector3().fromArray(bow(a, Math.min(3.315, y + e)));
    return v.sub(u).cross(q.sub(p)).normalize().toArray();
  };
  const patch = (
    h: Heap,
    [a0, a1]: number[],
    [y0, y1]: number[],
    colour: string,
    kind: number,
    out: number,
    n = 1,
    own?: (u: number, v: number) => number[][],
  ) => {
    for (let k = 0; k < n; k += 1) {
      const a = turnOf(a0 + ((a1 - a0) * k) / n),
        b = turnOf(a0 + ((a1 - a0) * (k + 1)) / n),
        on = (t: number, y: number): number[] => {
          const p = bow(t, y),
            m = across(t, y);
          return p.map((v, i) => v + m[i] * out);
        };
      h.quad(
        [on(a, y0), on(b, y0), on(b, y1), on(a, y1)],
        [across(a, y0), across(b, y0), across(b, y1), across(a, y1)],
        colour,
        kind,
        own?.(k / n, (k + 1) / n),
      );
    }
  };
  const nose = (h: Heap, fine: boolean, lamp: number) => {
    const cols = both(fine ? [90, 85, 74, 62, 44, 25, 8] : [90, 80, 62, 40, 14]),
      rows = fine
        ? [0.28, 0.36, 0.62, 0.86, 1.1, 1.25, 1.7, 2.15, 2.55, 2.84, 3.06, 3.22, 3.3, 3.32]
        : [0.28, 0.36, 1.1, 1.25, 2.55, 2.84, 3.06, 3.22, 3.32];
    for (let i = 1; i < cols.length; i += 1)
      for (let k = 1; k < rows.length; k += 1) {
        const a = turnOf(cols[i - 1]),
          b = turnOf(cols[i]),
          p = rows[k - 1],
          q = rows[k],
          mid = Math.abs(cols[i - 1] + cols[i]) / 2,
          [colour, kind] =
            q <= 0.361
              ? [BLACK, KIND.plain]
              : q <= 1.101
                ? [paint.nose, KIND.plain]
                : p >= 2.83
                  ? [paint.roof, KIND.plain]
                  : p >= 1.249 && q <= 2.551 && (mid < 62 || mid > 74)
                    ? [MASK, KIND.glass]
                    : [MASK, KIND.plain];
        h.quad(
          [bow(b, p), bow(a, p), bow(a, q), bow(b, q)],
          [across(b, p), across(a, p), across(a, Math.min(q, 3.31)), across(b, Math.min(q, 3.31))],
          colour,
          kind,
        );
      }
    patch(h, [26, -26], [2.6, 2.82], BLACK, KIND.sign, 0.02, fine ? 6 : 1, (u, v) => [
      [PART.sign, u, 0, 0],
      [PART.sign, v, 0, 0],
      [PART.sign, v, 1, 0],
      [PART.sign, u, 1, 0],
    ]);
    for (const s of [-1, 1]) patch(h, s > 0 ? [66, 40] : [-40, -66], [0.88, 1.0], LAMP, lamp, 0.015, fine ? 3 : 1);
    if (!fine) return;
    h.add(box(1.5, 0.12, 0.3), BLACK, KIND.plain, put(0, 0.5, TIP - 0.12));
    h.add(box(0.03, 1.0, 0.03), BLACK, KIND.plain, put(0.3, 1.75, TIP - 0.38, -0.54, 0, 0.35));
  };
  const door = (h: Heap, z: number, wide: number, fine: boolean) => {
    for (const s of [-1, 1]) {
      const face = (
        z0: number,
        z1: number,
        p0: number,
        p1: number,
        colour: string,
        kind: number,
        out: number,
        own?: number[],
      ) => {
        const c = [
          [s * (WIDE + out), p0, z0],
          [s * (WIDE + out), p0, z1],
          [s * (WIDE + out), p1, z1],
          [s * (WIDE + out), p1, z0],
        ];
        h.quad(s < 0 ? c : [...c].reverse(), [s, 0, 0], colour, kind, own);
      };
      face(z - wide / 2, z + wide / 2, SILL, HEAD, GREY, KIND.inside, -0.03);
      for (const t of [-1, 1]) {
        const own = [PART.leaf, t, wide / 2 - 0.04, 0],
          a = z + (t > 0 ? 0.005 : -wide / 2 + 0.015),
          b = z + (t > 0 ? wide / 2 - 0.015 : -0.005);
        face(a, b, SILL, HEAD, paint.door, KIND.plain, 0.004, own);
        face(a + 0.06, b - 0.06, 0.95, HEAD - 0.1, MASK, KIND.glass, fine ? 0.012 : 0.01, own);
      }
    }
  };
  const hood = (h: Heap, front: number, back: number, tall = 0.3) => {
    const y = 3.16,
      top = 3.3 + tall,
      a = 1.02,
      b = 0.8,
      f = [
        [-a, y, front],
        [a, y, front],
        [b, top, front - 0.35],
        [-b, top, front - 0.35],
      ],
      r = [
        [a, y, back],
        [-a, y, back],
        [-b, top, back + 0.35],
        [b, top, back + 0.35],
      ];
    h.quad(f, [0, 0.5, 0.86], paint.roof, KIND.plain);
    h.quad(r, [0, 0.5, -0.86], paint.roof, KIND.plain);
    h.quad([f[3], f[2], r[3], r[2]], [0, 1, 0], paint.roof, KIND.plain);
    h.quad([f[1], r[0], r[3], f[2]], [0.9, 0.43, 0], paint.roof, KIND.plain);
    h.quad([r[1], f[0], f[3], r[2]], [-0.9, 0.43, 0], paint.roof, KIND.plain);
  };
  const bogie = (h: Heap, z: number, fine: boolean) => {
    h.add(box(2.1, 0.2, 2.5), BLACK, KIND.plain, put(0, 0.2, z));
    if (!fine) return;
    for (const s of [-1, 1])
      for (const d of [-0.95, 0.95])
        h.add(
          new CylinderGeometry(0.31, 0.31, 0.12, 14).rotateZ(Math.PI / 2),
          GREY,
          KIND.plain,
          put(s * 0.77, 0.31, z + d),
          [PART.wheel, 0.31, z + d, s * 0.77],
        );
  };
  const fold = (h: Heap, fine: boolean) => {
    const all = ring(false),
      n = fine ? 5 : 1,
      from = 0.3,
      to = -0.3;
    for (let k = 0; k < n; k += 1)
      for (let i = 1; i < all.length; i += 1) {
        const at = (j: number, p: Side): number[] => {
            const u = j / n,
              m = fine && j % 2 ? 0.9 : 0.95;
            return [p.x * m, 0.4 + (p.y - 0.28) * 0.95 * (fine && j % 2 ? 0.985 : 1), from + (to - from) * u];
          },
          p = all[i - 1],
          q = all[i];
        h.quad([at(k, p), at(k + 1, p), at(k + 1, q), at(k, q)], [p.n, p.n, q.n, q.n], FOLD, KIND.plain);
      }
  };
  const pole = (h: Heap, z: number) => {
    const rod = (y: number, d: number, long: number, tilt: number, wide = 0.05) =>
      h.add(box(wide, 0.05, long), BLACK, KIND.plain, put(0, y, d, tilt));
    h.add(box(0.9, 0.08, 1.2), BLACK, KIND.plain, put(0, 3.62, z));
    rod(3.95, z - 0.45, 1.25, 0.6);
    rod(4.6, z - 0.4, 1.35, -0.62);
    h.add(box(1.5, 0.04, 0.28), BLACK, KIND.plain, put(0, 4.97, z + 0.12));
  };
  const between = (from: number, to: number, doors: number[][], aim: number): number[][] => {
    const cuts = [from, ...doors.flatMap(([z, w]) => [z + w / 2, z - w / 2]), to],
      out: number[][] = [];
    for (let k = 0; k < cuts.length; k += 2) {
      const a = cuts[k] - 0.14,
        b = cuts[k + 1] + 0.14,
        n = Math.max(1, Math.round((a - b) / aim));
      if (a - b > 0.5)
        for (let i = 0; i < n; i += 1)
          out.push([a - ((a - b) * i) / n - (i ? 0.05 : 0), a - ((a - b) * (i + 1)) / n + (i < n - 1 ? 0.05 : 0)]);
    }
    return out;
  };
  const flip = (h: Heap, by: number) => {
    for (let k = 0; k < h.at.length; k += 3) {
      h.at[k] *= -1;
      h.at[k + 2] = by - h.at[k + 2];
      h.up[k] *= -1;
      h.up[k + 2] *= -1;
    }
    for (let k = 0; k < h.part.length; k += 4) {
      if (h.part[k] === PART.leaf) h.part[k + 1] *= -1;
      if (h.part[k] === PART.wheel) {
        h.part[k + 2] = by - h.part[k + 2];
        h.part[k + 3] *= -1;
      }
    }
  };
  const garden = (h: Heap, front: number, back: number, fine: boolean) => {
    const boxes = [front - 0.75, back + 0.75],
      long = front - back - 3.2;
    for (const z of boxes) {
      h.add(box(1.5, 0.3, 1.2), paint.low[0], KIND.plain, put(0, 3.36, z));
      for (const [k, x] of (fine ? [-0.52, -0.18, 0.2, 0.55] : [0]).entries())
        h.add(
          new IcosahedronGeometry(1, fine ? 1 : 0),
          GREEN[k % 3],
          KIND.plain,
          put(
            x,
            3.56,
            z + (fine ? (k % 2 ? 0.2 : -0.18) : 0),
            k,
            k * 2,
            0,
            fine ? [0.3, 0.24 + 0.06 * (k % 3), 0.46] : [0.8, 0.34, 0.62],
          ),
        );
    }
    if (long < 0.8) return;
    const n = Math.max(1, Math.round(long / 1.7));
    for (let k = 0; k < n; k += 1)
      h.add(
        box(1.7, 0.05, long / n - 0.06),
        k % 2 ? "#14263d" : "#182c46",
        KIND.plain,
        put(0, 3.38, front - 1.6 - (long * (k + 0.5)) / n),
      );
  };
  const cab = (h: Heap, fine: boolean, lamp: number): number[][] => {
    const back = TIP - BODY + GAP;
    nose(h, fine, lamp);
    shell(h, { front: 0, back, doors: front, panes: between(0.05, back, front, fine ? 1.5 : 9), red: paint.cut }, fine);
    plate(h, back, -1);
    for (const [z, w] of front) door(h, z, w, fine);
    if (green) garden(h, -0.3, back - 0.1, fine);
    else {
      hood(h, -0.6, -4.6);
      hood(h, -5.0, -9.6, 0.24);
    }
    bogie(h, -4.3, fine);
    return front;
  };
  return {
    [`${name}-front`]: {
      front: TIP,
      rear: TIP - BODY + GAP,
      axles: [-4.3],
      room: [1.75, TIP - BODY + 0.3],
      build: (h: Heap, fine: boolean): number[][] => cab(h, fine, KIND.lamp),
    },
    [`${name}-mid`]: {
      front: -GAP,
      rear: GAP - REST,
      axles: [-REST / 2],
      room: [-0.3, 0.3 - REST],
      build: (h: Heap, fine: boolean): number[][] => {
        const from = -GAP,
          back = GAP - REST;
        shell(
          h,
          { front: from, back, doors: middle, panes: between(from, back, middle, fine ? 1.5 : 9), red: Infinity },
          fine,
        );
        plate(h, from, 1);
        plate(h, back, -1);
        fold(h, fine);
        for (const [z, w] of middle) door(h, z, w, fine);
        if (green) garden(h, -0.45, 0.45 - REST, fine);
        else {
          hood(h, -0.8, 0.8 - REST);
          bogie(h, -REST / 2, fine);
        }
        return middle;
      },
    },
    [`${name}-rear`]: {
      front: -GAP,
      rear: -BODY,
      axles: [-BODY + TIP + 4.3],
      room: [-0.3, -BODY + 1.25],
      build: (h: Heap, fine: boolean): number[][] => {
        const doors = cab(h, fine, KIND.brake);
        if (!green) pole(h, -7.4);
        flip(h, TIP - BODY);
        fold(h, fine);
        return doors.map(([z, w]) => [TIP - BODY - z, w]);
      },
    },
  };
};
const RAIL = {
  name: "rail",
  BODY: 13.5,
  REST: 10.8,
  front: [
    [-1.75, 1.3],
    [-7.1, 1.3],
  ],
  middle: [
    [-2.7, 1.3],
    [-8.1, 1.3],
  ],
  paint: { nose: "#b8100d", door: "#b8100d", low: ["#e9ebea"], high: "#e9ebea", roof: "#cfd3d4", cut: -2.6 },
};
const TRAM = {
  name: "tram",
  BODY: 9.2,
  REST: 7,
  front: [[-1.75, 1.3]],
  middle: [[-3.5, 1.3]],
  green: true,
  paint: {
    nose: "#1f5a48",
    door: "#d98a2b",
    low: ["#8a5a31", "#a06c3d"],
    high: "#efe5cf",
    roof: "#e6dcc4",
    cut: -0.95,
  },
};
const rows: { id: string; front: number; rear: number; axles: number[]; doors: number[]; room: number[] }[] = [];
const fleet: [{ name: string; cars: number }, Record<string, Section>][] = [
  [{ name: "two trains", cars: 2 }, vehicle(RAIL)],
  [{ name: "a tram", cars: 1 }, vehicle(TRAM)],
];
for (const [{ name, cars }, sections] of fleet) {
  const total = { near: 0, far: 0 };
  const levels: ("near" | "far")[] = ["near", "far"];
  for (const [id, s] of Object.entries(sections)) {
    let doors: number[][] = [];
    for (const level of levels) {
      const h = heap();
      doors = s.build(h, level === "near");
      total[level] += (await cast(id, level, h)) * (id.endsWith("mid") ? 2 : 1) * cars;
    }
    rows.push({ id, front: s.front, rear: s.rear, axles: s.axles, doors: doors.map(([z]) => z), room: s.room });
  }
  console.log(name, total);
  if (total.near > 15000 || total.far > 3000) throw new Error("too many triangles");
}
list(rows);
