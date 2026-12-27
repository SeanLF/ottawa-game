import table from "./shapes.json" with { type: "json" };

type Row = readonly number[];
type V3 = [number, number, number];
export type Kind = keyof typeof table;
export interface Wing {
  at: V3;
  half: number;
  chord: Row[];
  sweep: Row[];
  thick: number;
  rest: { from: number; to: number; low: Row[]; high: Row[]; out: number };
}
export interface Neck {
  at: [number, number];
  way: number;
  long: V3;
  rings: Row[];
}
/** `beat`: when the right and the left one step, as a part of the round of 6.28. Fore legs rise with the body when it sits up. */
export interface Leg {
  hip: [number, number];
  side: number;
  beat: [number, number];
  fore?: boolean;
  rings: Row[];
  foot: Row[];
}
export interface Ears {
  at: V3;
  tall: number;
  wide: number;
  out: number;
  back: number;
}
/** A bird has wings, a beast ears and a tail that bends as the neck does. */
export interface Shape {
  body: Row[];
  tail?: Neck;
  neck: Neck;
  head: Row[];
  legs: Leg[];
  wing?: Wing;
  ears?: Ears /** How far it sinks when it sits. */;
  drop: number /** How high the water stands on it. */;
  floats: number /** Metres that all its legs make in one round. */;
  stride: number;
}
export const shapes = table as unknown as Record<Kind, Shape>;
export const KINDS = Object.keys(table) as Kind[];
/** Those that are made here. The others only have bones in shapes.json, their bodies are in found.json. */
export const LOFTED = KINDS.filter((kind) => shapes[kind].neck.rings.length > 0);
/** How many rings and sides there are, near and far. */
export interface Grain {
  tail: number;
  body: number;
  neck: number;
  head: number;
  round: number;
  leg: number;
  foot: number;
  legs: number;
  span: number;
  chord: number /** How much farther the folded wing stands off, where few corners would cut into it. */;
  off: number;
}
export const NEAR: Grain = {
    tail: 9,
    body: 13,
    neck: 13,
    head: 15,
    round: 18,
    leg: 5,
    foot: 4,
    legs: 6,
    span: 12,
    chord: 5,
    off: 0,
  },
  FAR: Grain = {
    tail: 4,
    body: 5,
    neck: 4,
    head: 5,
    round: 8,
    leg: 2,
    foot: 2,
    legs: 3,
    span: 5,
    chord: 3,
    off: 0.012,
  };
/** Which way a corner moves. */
export const PART = { body: 0, neck: 1, leg: 2, wing: 3, tail: 4 } as const;
/** Rows of the table on the graphics chip for each kind: place and s, normal and part, picture and side, the other place, the other normal. The last two cells of a row hold the kind's own numbers. */
export const ROWS = 5,
  OWN = 2;
const RAD = Math.PI / 180;

/** A smooth line through rows whose first number grows. */
export const through = (rows: readonly Row[], at: number, column = 1): number => {
  const n = rows.length;
  if (at <= rows[0][0]) return rows[0][column];
  if (at >= rows[n - 1][0]) return rows[n - 1][column];
  let k = 0;
  while (rows[k + 1][0] < at) k += 1;
  const [a, b] = [rows[k], rows[k + 1]],
    h = b[0] - a[0],
    t = (at - a[0]) / h,
    slope = (i: number): number => {
      const p = rows[Math.max(0, i - 1)],
        q = rows[Math.min(n - 1, i + 1)],
        here = rows[i],
        back = i > 0 ? (here[column] - p[column]) / (here[0] - p[0]) : null,
        on = i < n - 1 ? (q[column] - here[column]) / (q[0] - here[0]) : null;
      return back === null || on === null ? (back ?? on ?? 0) : back * on <= 0 ? 0 : (2 * back * on) / (back + on);
    };
  return (
    (2 * t ** 3 - 3 * t ** 2 + 1) * a[column] +
    (t ** 3 - 2 * t ** 2 + t) * h * slope(k) +
    (3 * t ** 2 - 2 * t ** 3) * b[column] +
    (t ** 3 - t ** 2) * h * slope(k + 1)
  );
};
/** The middle of a neck of three arcs, so far along it, and which way it points there. Turns are in radians; draw.ts does the same on the graphics chip. */
export const curl = ({ at, way, long }: Neck, turns: Row, s: number): { x: number; y: number; a: number } => {
  let x = at[0],
    y = at[1],
    a = way * RAD,
    left = s;
  for (let k = 0; k < 3; k += 1) {
    const l = Math.max(0, k < 2 ? Math.min(left, long[k]) : Math.min(left, long[2])),
      t = (turns[k] * l) / long[k];
    if (Math.abs(t) < 1e-4) {
      x += l * Math.cos(a);
      y += l * Math.sin(a);
    } else {
      x += (l / t) * (Math.sin(a + t) - Math.sin(a));
      y += (l / t) * (Math.cos(a) - Math.cos(a + t));
    }
    a += t;
    left -= l;
  }
  return { x, y, a };
};
export const longOf = ({ long }: Neck): number => long[0] + long[1] + long[2];
/** Where the end of its bill is over its feet, for a neck bent so and a body tipped so. */
export const tipOf = (kind: Kind, turns: Row, pitch: number): { x: number; y: number } => {
  const {
      neck,
      head,
      legs: [{ hip }],
    } = shapes[kind],
    { x, y, a } = curl(neck, turns, longOf(neck)),
    [far, , , up] = head[head.length - 1],
    px = x + far * Math.cos(a) - up * Math.sin(a) - hip[0],
    py = y + far * Math.sin(a) + up * Math.cos(a) - hip[1];
  return {
    x: hip[0] + px * Math.cos(pitch) - py * Math.sin(pitch),
    y: hip[1] + px * Math.sin(pitch) + py * Math.cos(pitch),
  };
};

export interface Lofted {
  cells: Float32Array;
  index: number[];
  count: number;
}
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (v: V3): V3 => {
    const l = Math.hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  },
  minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** The bend under the skull is short and sharp, so a third of the rings lie in it. */
const bends = (n: number, [a, b, c]: V3): number[] => {
  const last = Math.max(1, Math.round(n / 3));
  return [...spread(n - last, 0, a + b), ...Array.from({ length: last }, (_, k) => a + b + (c * (k + 1)) / last)];
};
const spread = (n: number, a: number, b: number): number[] =>
  Array.from({ length: n }, (_, k) => a + ((b - a) * k) / (n - 1));

/** One animal as a smooth net: all kinds have the same corners in the same order, so all of them are one draw call. `upright` bends the neck the way the normals are worked out. */
export const loft = (kind: Kind, g: Grain, upright: Row, tailUp: Row = [0, 0, 0]): Lofted => {
  const { body, tail: brush, neck, head, legs, wing, ears } = shapes[kind],
    out: number[] = [],
    index: number[] = [],
    whole = longOf(neck);
  let count = 0;
  const add = (
    at: V3,
    s: number,
    n: V3,
    part: number,
    uv: [number, number],
    side: number,
    t: number,
    other: V3 = at,
    otherN: V3 = n,
    beat = 0,
    fore = 0,
  ): void => {
    out.push(...at, s, ...n, part, ...uv, side, t, ...other, beat, ...otherN, fore);
    count += 1;
  };
  const sheet = (
    rows: number,
    columns: number,
    round: boolean,
    place: (r: number, c: number) => V3,
    make: (r: number, c: number, n: V3, at: V3) => void,
    flip = false,
  ): void => {
    const from = count,
      at = Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => place(r, c)));
    for (let r = 0; r < rows; r += 1)
      for (let c = 0; c < columns; c += 1) {
        const up = minus(at[Math.min(rows - 1, r + 1)][c], at[Math.max(0, r - 1)][c]),
          on = round
            ? minus(at[r][(c + 1) % columns], at[r][(c + columns - 1) % columns])
            : minus(at[r][Math.min(columns - 1, c + 1)], at[r][Math.max(0, c - 1)]),
          n = unit(cross(on, up));
        make(r, c, flip ? [-n[0], -n[1], -n[2]] : n, at[r][c]);
      }
    for (let r = 0; r < rows - 1; r += 1)
      for (let c = 0; c < (round ? columns : columns - 1); c += 1) {
        const a = from + r * columns + c,
          b = from + r * columns + ((c + 1) % columns),
          d = a + columns,
          e = b + columns;
        if (flip) index.push(a, d, b, b, d, e);
        else index.push(a, b, d, b, e, d);
      }
  };
  const tail = body[0][0],
    chest = body[body.length - 1][0],
    tip = head[head.length - 1][0];
  const rings = [
    ...(brush ? spread(g.tail, longOf(brush), 0).map((l) => ({ part: PART.tail as number, s: l })) : []),
    ...spread(brush ? g.body : g.tail + g.body, tail, chest).map((x) => ({ part: PART.body as number, s: x })),
    ...bends(g.neck, neck.long).map((s) => ({ part: PART.neck as number, s })),
    ...spread(g.head, head[0][0] * 0.6, tip).map((a) => ({ part: PART.neck as number, s: whole + a })),
  ];
  const ring = (k: number, angle: number): { at: V3; own: V3; a: number } => {
    const { part, s } = rings[k],
      c = Math.cos(angle),
      q = Math.sin(angle);
    if (part === PART.body) {
      const at: V3 = [s, through(body, s, 1) + c * through(body, s, 3), q * through(body, s, 2)];
      return { at, own: at, a: 0 };
    }
    if (part === PART.tail && brush) {
      const mid = curl(brush, tailUp, s),
        y = -c * through(brush.rings, s, 2),
        z = q * through(brush.rings, s, 1);
      return { at: [mid.x - y * Math.sin(mid.a), mid.y + y * Math.cos(mid.a), z], own: [0, y, z], a: mid.a };
    }
    const on = s > whole,
      a = s - whole,
      w = on ? through(head, a, 1) : through(neck.rings, s, 1),
      h = on ? through(head, a, 2) : through(neck.rings, s, 2),
      up = on ? through(head, a, 3) : 0,
      mid = curl(neck, upright, Math.min(s, whole)),
      x = on ? a : 0,
      y = up + c * h;
    return {
      at: [mid.x + x * Math.cos(mid.a) - y * Math.sin(mid.a), mid.y + x * Math.sin(mid.a) + y * Math.cos(mid.a), q * w],
      own: [x, y, q * w],
      a: mid.a,
    };
  };
  sheet(
    rings.length,
    g.round,
    true,
    (r, c) => ring(r, (c / g.round) * 2 * Math.PI).at,
    (r, c, n) => {
      const angle = (c / g.round) * 2 * Math.PI,
        { own, a } = ring(r, angle),
        half = c <= g.round / 2 ? (2 * c) / g.round : 2 - (2 * c) / g.round,
        { part, s } = rings[r];
      add(
        own,
        part === PART.body ? 0 : part === PART.tail ? s : Math.min(s, whole),
        [n[0] * Math.cos(a) + n[1] * Math.sin(a), n[1] * Math.cos(a) - n[0] * Math.sin(a), n[2]],
        part,
        [uOf(kind, part, s), half * 0.5],
        0,
        0,
      );
    },
  );
  for (const pair of [0, 1])
    for (const side of [1, -1]) {
      const leg = legs[pair],
        n = g.leg + g.foot;
      if (!leg) {
        sheet(
          n,
          g.legs,
          true,
          () => [legs[0].hip[0], legs[0].hip[1], 0],
          (r, _c, m, at) => {
            add(at, 0, m, PART.leg, [r / (n - 1), 0.94], side, 1, at, [at[0], at[1], 0]);
          },
        );
        continue;
      }
      const { hip, rings: bones, foot, beat, fore } = leg,
        long = spread(g.leg, bones[0][1], bones[bones.length - 1][1]),
        down = bones.map(([x, y, w]) => [-y, x, w]),
        toes = spread(g.foot, foot[0][0], foot[foot.length - 1][0]),
        ankle = bones[bones.length - 1];
      sheet(
        n,
        g.legs,
        true,
        (r, c) => {
          const angle = (c / g.legs) * 2 * Math.PI,
            z = side * leg.side;
          if (r < g.leg) {
            const y = long[r],
              w = through(down, -y, 2);
            return [through(down, -y, 1) + Math.cos(angle) * w, y, z + Math.sin(angle) * w];
          }
          const x = toes[r - g.leg];
          return [
            x,
            through(foot, x, 1) + Math.cos(angle) * through(foot, x, 3),
            z + Math.sin(angle) * through(foot, x, 2),
          ];
        },
        (r, _c, m, at) => {
          add(
            at,
            0,
            m,
            PART.leg,
            [r / (n - 1), fore ? 0.965 : 0.925],
            side,
            r / (n - 1),
            r < g.leg ? at : [ankle[0], ankle[1], at[2]],
            [hip[0], hip[1], 0],
            beat[side > 0 ? 0 : 1],
            fore ? 1 : 0,
          );
        },
      );
    }
  if (ears)
    for (const side of [1, -1])
      for (const under of [false, true]) {
        const leaf = (t: number, c: number): V3 => {
          const w = ears.wide * Math.sin(Math.PI * (0.22 + 0.78 * t)) ** 0.6,
            cup = (1 - (2 * c - 1) ** 2) * w * 0.35;
          return [
            ears.at[0] - t * ears.tall * Math.tan(ears.back * RAD) + (c - 0.5) * 2 * w,
            ears.at[1] + t * ears.tall,
            side * (ears.at[2] + t * ears.tall * Math.tan(ears.out * RAD) - cup + (under ? 0 : ears.wide * 0.14)),
          ];
        };
        sheet(
          g.span + 1,
          g.chord + 1,
          false,
          (r, c) => leaf(r / g.span, 1 - c / g.chord),
          (r, c, n, at) => {
            const out = n[2] * side > 0;
            add(
              at,
              whole,
              out === !under ? n : [-n[0], -n[1], -n[2]],
              PART.neck,
              [0.02 + (0.96 * r) / g.span, (under ? 0.71 : 0.51) + (0.18 * c) / g.chord],
              side,
              r / g.span,
            );
          },
          side > 0 === under,
        );
      }
  if (!wing) return { cells: new Float32Array(out), index, count };
  const { at: joint, half, chord, sweep, thick, rest } = wing;
  for (const side of [1, -1])
    for (const under of [false, true]) {
      const open = (t: number, c: number): V3 => {
        const wide = through(chord, t),
          lip = Math.sin(Math.PI * Math.sqrt(c)) * thick * (1 - t * 0.7);
        return [
          joint[0] + through(sweep, t) - c * wide,
          joint[1] + Math.sin(Math.PI * c) * 0.14 * wide + (under ? -lip * 0.35 : lip),
          side * (joint[2] + t * half),
        ];
      };
      const shut = (t: number, c: number): V3 => {
        const x = rest.from + (rest.to - rest.from) * t,
          low = through(rest.low, t),
          high = through(rest.high, t),
          angle = (low + (high - low) * c) * RAD,
          out = (rest.out + g.off) * (1 - 1.5 * c ** 4) + (under ? -0.004 : Math.sin(Math.PI * c) * 0.007);
        return [
          x,
          through(body, x, 1) + Math.cos(angle) * (through(body, x, 3) + out),
          side * Math.sin(angle) * (through(body, x, 2) + out),
        ];
      };
      const spans = spread(g.span + 1, 0, 1),
        chords = spread(g.chord + 1, 0, 1),
        faces = side > 0 === under,
        spreadN: V3[] = [];
      sheet(
        g.span + 1,
        g.chord + 1,
        false,
        (r, c) => open(spans[r], chords[c]),
        (_r, _c, n) => {
          spreadN.push(n[1] * (under ? -1 : 1) < 0 ? [-n[0], -n[1], -n[2]] : n);
        },
      );
      index.length -= g.span * g.chord * 6;
      let k = 0;
      sheet(
        g.span + 1,
        g.chord + 1,
        false,
        (r, c) => shut(spans[r], chords[c]),
        (r, c, n, at) => {
          const outward = n[1] * Math.cos(1) + n[2] * side * Math.sin(1) > 0,
            own: V3 = outward === !under ? n : [-n[0], -n[1], -n[2]];
          add(
            at,
            0,
            own,
            PART.wing,
            [0.01 + 0.98 * spans[r], (under ? 0.71 : 0.51) + 0.18 * chords[c]],
            side,
            spans[r],
            open(spans[r], chords[c]),
            spreadN[k],
          );
          k += 1;
        },
        faces,
      );
    }
  return { cells: new Float32Array(out), index, count };
};
/** Where along the picture a ring lies: a third for the body, a quarter for the neck, the rest for the head, whose eyes and cheeks need it most. */
export const BANDS = { tail: 0.18, body: 0.4, neck: 0.62 };
export const uOf = (kind: Kind, part: number, s: number): number => {
  const { body, neck, head, tail } = shapes[kind],
    whole = longOf(neck),
    a = body[0][0],
    b = body[body.length - 1][0],
    tip = head[head.length - 1][0],
    from = tail ? BANDS.tail : 0;
  if (part === PART.tail && tail) return from * (1 - s / longOf(tail));
  return part === PART.body
    ? from + ((BANDS.body - from) * (s - a)) / (b - a)
    : s <= whole
      ? BANDS.body + ((BANDS.neck - BANDS.body) * s) / whole
      : BANDS.neck + ((1 - BANDS.neck) * (s - whole)) / tip;
};
/** The numbers of a kind that the shader needs, one column of cells after the other: neck, legs, wings and tail. */
export const ownOf = (kind: Kind): number[] => {
  const {
      neck,
      legs: [{ hip }],
      wing,
      drop,
      tail,
    } = shapes[kind],
    way = (n?: Neck): number[] => (n ? [...n.at, n.way * RAD] : [0, 0, 0]);
  return [
    ...way(neck),
    drop,
    ...neck.long,
    0,
    ...hip,
    wing ? 0 : 1,
    0,
    ...(wing?.at ?? [0, 0, 0]),
    wing?.half ?? 0,
    ...way(tail),
    0,
    ...(tail?.long ?? [1, 1, 1]),
    0,
  ];
};
