import { type Blueprint, beside, type Box, doorsOf, edgesOf, gaps, heightOf, sidesOf, through } from "./blueprint.ts";
import { fit, hangs, type Kit, type Laid } from "./fittings.ts";
import { glasshouse } from "./glasshouse.ts";
import { lancet } from "./gothic.ts";
import { dome } from "./library.ts";
import { type Hole, type Mason, outlineOf, type Side } from "./mason.ts";
import { gable, nave } from "./nave.ts";
import type { Point, Segment } from "./plan.ts";
import { fan } from "./rotunda.ts";
import { shaftUp } from "./shaft.ts";
import type { Tint } from "./shell.ts";
import { tent } from "./tent.ts";
import { arches, halfOf } from "./arches.ts";
import { decksUp, flightsUp, lightOutline, lightsUp } from "./decks.ts";
import { girders } from "./girders.ts";
import { trusses, under } from "./truss.ts";
import { arcAt, barrel, underArch, underBays, type Vault } from "./vault.ts";
import { yardUp } from "./yard.ts";

/** What the builder needs of a hall. */
type Shape = Omit<Blueprint, "looks">;
type Room = Blueprint["rooms"][number];
type Edge = Blueprint["windows"][number]["side"];
type Lined = Blueprint["lined"];
const SIDES: Edge[] = ["front", "right", "back", "left"],
  GREY = (v: number): Tint => [v, v, v],
  DEEP = 0.38,
  PANEL = 4.3,
  CURVE = 18;
const longOf = ([ax, ay, bx, by]: Segment): number => Math.hypot(bx - ax, by - ay);
/** The mouldings, out from the wall and up, their top at nothing. */
const CORNICE: Side[] = [
    [0, -1.7],
    [0.07, -1.7],
    [0.07, -1.42],
    [0.11, -1.4],
    [0.11, -1.12],
    [0.17, -1.06],
    [0.1, -1],
    [0.1, -0.62],
    [0.2, -0.52],
    [0.2, -0.36],
    [0.5, -0.32],
    [0.5, -0.18],
    [0.6, -0.04],
    [0.6, 0],
    [0, 0.03],
  ],
  FOOT: Side[] = [
    [0.09, 0],
    [0.09, 0.2],
    [0.05, 0.27],
    [0, 0.3],
  ];
const lifted = (s: readonly Side[], up: number, high = 1): Side[] => s.map(([a, b]) => [a, up + b * high]);
/** A row of small blocks under a cornice. */
const teeth = (m: Mason, [ax, ay, bx, by]: Segment, up: number, tint: Tint, step = 0.34): void => {
  const l = Math.hypot(bx - ax, by - ay),
    ux = (bx - ax) / l,
    uy = (by - ay) / l,
    turn = Math.atan2(uy, ux);
  for (let s = step / 2; s < l; s += step)
    m.block([ax + ux * s, ay + uy * s], turn, [-step * 0.3, step * 0.3], [-0.36, -0.08], [up - 0.52, up - 0.35], tint);
};

/** Where along a wall something begins and ends, as a hole in it. */
const holesOf = (h: Shape, r: Room, wall: Segment): Hole[] => {
  const own = (boxes: readonly { box: Box; high: number; round?: boolean; pointed?: boolean }[]): Hole[] =>
    boxes.flatMap(({ box, high, round, pointed }) =>
      gaps(wall, [box]).map(([a, b]) => ({
        at: (a + b) / 2,
        half: (b - a) / 2,
        low: 0,
        top: Math.min(high, r.high),
        round: round === true,
        pointed,
      })),
    );
  return own([
    ...h.ways.filter((w) => w.level === r.level),
    ...h.stairs.filter((s) => !s.rail && s.levels.includes(r.level)).map((s) => ({ box: s.box, high: r.high })),
    ...(h.door.level === r.level ? doorsOf(h) : []),
  ]);
};
/** The doorways of the floors that hang in a tall room, and the windows between it and the next one, as holes in the middle of a wall. */
const upperOf = (h: Shape, r: Room, wall: Segment): Point[][] => {
  const z = heightOf(h, r.level),
    on = (box: Box, make: (at: number, half: number) => Point[]): Point[][] =>
      gaps(wall, [box]).map(([a, b]) => make((a + b) / 2, (b - a) / 2));
  return [
    ...h.ways
      .filter((w) => w.level !== r.level && h.decks.some((d) => d.level === w.level && d.room === r.id))
      .flatMap((w) =>
        on(w.box, (at, half) => {
          const low = heightOf(h, w.level) - z;
          return outlineOf({ at, half, low, top: low + w.high, round: w.round, pointed: w.pointed });
        }),
      ),
    ...h.lights
      .filter((l) => l.from >= z && l.to <= z + r.high)
      .flatMap((l) => on(l.box, (at, half) => lightOutline({ at, half, low: l.from - z, top: l.to - z }))),
  ];
};
/** An outline that stands on the floor, with the doorways cut out of its foot. */
/** The panels under a height, with the lower parts of the windows cut out of their upper edge. */
const cutTop = (a: number, b: number, top: number, panes: readonly Hole[]): Point[] => [
  [a, 0],
  [b, 0],
  [b, top],
  ...[...panes]
    .filter((w) => w.at > a && w.at < b)
    .sort((p, q) => q.at - p.at)
    .flatMap((w): Point[] => [
      [w.at + w.half, top],
      [w.at + w.half, w.low],
      [w.at - w.half, w.low],
      [w.at - w.half, top],
    ]),
  [a, top],
];
const cutFoot = (outline: readonly Point[], doors: readonly Hole[]): Point[] => {
  const [a, b, ...head] = outline,
    cuts = [...doors]
      .sort((p, q) => p.at - q.at)
      .flatMap((d): Point[] => {
        const [first, last, ...rest] = outlineOf(d);
        return [first, ...rest.reverse(), last];
      });
  return [a, ...cuts, b, ...head];
};
const vaultOf = (r: Room): Vault | null => (r.ceiling.kind === "barrel" ? r.ceiling : null);
const topOf = (r: Room, side: Edge | undefined, wall: Segment): Point[] => {
  const long = longOf(wall),
    { ceiling: c } = r,
    ends = side === "left" || side === "right";
  if (c.kind === "barrel")
    return ends ? underArch(long, c.spring, c.radius) : underBays(long, c, wall[0], side === "front" ? 1 : -1);
  if (c.kind === "arc")
    return ends
      ? [
          [0, 0],
          [long, 0],
          ...Array.from({ length: CURVE + 1 }, (_, k): Point => {
            const s = long * (1 - k / CURVE);
            return [s, arcAt(c.spring, r.high, long, s - long / 2)];
          }),
        ]
      : [
          [0, 0],
          [long, 0],
          [long, c.spring],
          [0, c.spring],
        ];
  if (c.kind === "arches") {
    const half = halfOf(c);
    return ends
      ? [
          [0, 0],
          [long, 0],
          ...half.map(([v, up]): Point => [long / 2 + v, up]),
          ...half
            .slice(0, -1)
            .reverse()
            .map(([v, up]): Point => [long / 2 - v, up]),
        ]
      : [
          [0, 0],
          [long, 0],
          [long, half[0][1]],
          [0, half[0][1]],
        ];
  }
  if (c.kind === "nave" && !ends) return gable(long, c, r.high);
  if (c.kind === "trusses")
    return side === "front" || side === "back"
      ? under(long, c.low, r.high)
      : [
          [0, 0],
          [long, 0],
          [long, c.low],
          [0, c.low],
        ];
  if (c.kind === "tent" || c.kind === "glass")
    return [
      [0, 0],
      [long, 0],
      [long, c.low],
      [0, c.low],
    ];
  const high = c.kind === "nave" || c.kind === "fan" ? c.low : r.high;
  if (c.kind === "dome")
    return [
      [0, 0],
      [long, 0],
      [long, c.spring],
      ...Array.from({ length: CURVE + 1 }, (_, k): Point => {
        const u = 1 - (2 * k) / CURVE;
        return [(long * (1 + u)) / 2, c.spring + lancet(u) * (c.side - c.spring)];
      }),
      [0, c.spring],
    ];
  return [
    [0, 0],
    [long, 0],
    [long, high],
    [0, high],
  ];
};
/** A window narrower than twice this has two sashes of wide panes and thin bars. */
const SLIM = 0.9,
  /** Half as wide as the frame of a large pane. */ EDGE = 0.035;
/** Lighter and less red than the wood of the old halls. */
const OAK: Tint = [0.92, 1.05, 1.4];
/** A window without glass or bars, through which one sees the city: a frame of wood, a broad sill, and a slim post between two of them. */
const clear = (kit: Kit, wall: Segment, z: number, w: Hole, lined: Lined): void => {
  const long = longOf(wall),
    ux = (wall[2] - wall[0]) / long,
    uy = (wall[3] - wall[1]) / long,
    turn = Math.atan2(uy, ux),
    spot = (s: number, out: number): Point => [wall[0] + ux * s + uy * out, wall[1] + uy * s - ux * out];
  kit[lined].reveal(wall, z, w, DEEP, GREY(0.9), true);
  for (const e of [-1, 1])
    kit.wood.block(
      spot(w.at + e * (w.half - 0.025), DEEP - 0.05),
      turn,
      [-0.025, 0.025],
      [-0.05, 0.05],
      [z + w.low, z + w.top],
      OAK,
    );
  kit.wood.block(spot(w.at, DEEP - 0.05), turn, [-w.half, w.half], [-0.05, 0.05], [z + w.top - 0.05, z + w.top], OAK);
  kit.wood.block(
    spot(w.at, DEEP / 2 - 0.09),
    turn,
    [-w.half - 0.05, w.half + 0.05],
    [-DEEP / 2 - 0.09, DEEP / 2 + 0.09],
    [z + w.low - 0.05, z + w.low + 0.02],
    OAK,
  );
};
/** The colours of stained glass, and how large its panes are. */
const INKS = {
    rim: [
      [0.72, 0.13, 0.1],
      [0.14, 0.3, 0.68],
    ],
    heart: [
      [0.95, 0.72, 0.24],
      [0.2, 0.5, 0.32],
      [0.95, 0.72, 0.24],
    ],
    pale: [
      [0.8, 0.88, 0.92],
      [0.92, 0.9, 0.78],
      [0.74, 0.86, 0.82],
    ],
  } satisfies Record<string, Tint[]>,
  PANE = 0.2,
  LEAD = 0.012;
/** Panes of many colours in a pattern without a picture, before the daylight of a window: pale ones, a border of red and blue, and lozenges of gold and green up the middle. */
const stain = (kit: Kit, wall: Segment, z: number, w: Hole): void => {
  const n = Math.max(2, Math.round((w.half * 2) / PANE)),
    each = (w.half * 2) / n,
    spring = w.round ? w.top - w.half : w.top;
  for (let j = 0; w.low + each * j < w.top - 0.02; j += 1)
    for (let k = 0; k < n; k += 1) {
      const s = w.at - w.half + each * k,
        up = w.low + each * j,
        top = Math.min(w.top, up + each),
        far = Math.abs(k + 0.5 - n / 2),
        wide = Math.max(Math.abs(s - w.at), Math.abs(s + each - w.at));
      if (top > spring && w.round && Math.hypot(wide, top - spring) > w.half) continue;
      const beat = j % 6,
        heart = beat < 3 && far < (beat === 1 ? 1.6 : 0.6 + (n % 2 ? 0 : 0.5)),
        row: Tint[] = far > n / 2 - 1 ? INKS.rim : heart ? INKS.heart : INKS.pale;
      kit.glass.face(
        wall,
        z,
        [
          [s + LEAD, up + LEAD],
          [s + each - LEAD, up + LEAD],
          [s + each - LEAD, top - LEAD],
          [s + LEAD, top - LEAD],
        ],
        [],
        row[(heart ? beat : j + k) % row.length],
        DEEP - 0.02,
      );
    }
};
/** A window with its deep frame, its bars, and the daylight behind them. */
const glaze = (
  kit: Kit,
  wall: Segment,
  z: number,
  w: Hole,
  lined: Lined,
  large = false,
  empty = false,
  sheets?: readonly [number, number],
): void => {
  const l = longOf(wall),
    ux = (wall[2] - wall[0]) / l,
    uy = (wall[3] - wall[1]) / l,
    turn = Math.atan2(uy, ux),
    rim = outlineOf(w),
    spring = w.round ? w.top - w.half : w.top,
    wide = (up: number): number => (up <= spring ? w.half : Math.sqrt(Math.max(0, w.half ** 2 - (up - spring) ** 2)));
  kit[lined].reveal(wall, z, w, DEEP, GREY(0.86), true);
  if (!empty) kit.glass.face(wall, z, rim, [], GREY(1), DEEP);
  const bar = (s0: number, s1: number, low: number, top: number, thick: number): void => {
    const mid = (s0 + s1) / 2;
    kit.metal.block(
      [wall[0] + ux * mid + uy * (DEEP - 0.05), wall[1] + uy * mid - ux * (DEEP - 0.05)],
      turn,
      [-(s1 - s0) / 2, (s1 - s0) / 2],
      [-thick / 2, thick / 2],
      [z + low, z + top],
      GREY(0.42),
    );
  };
  if (sheets) {
    const [n, rows] = sheets;
    for (let k = 0; k <= n; k += 1) {
      const s = w.at - w.half + (w.half * 2 * k) / n,
        thick = k % n ? 0.022 : 0.05;
      bar(s - thick, s + thick, w.low, w.top, k % n ? 0.16 : 0.1);
    }
    for (let k = 0; k <= rows; k += 1) {
      const up = w.low + ((w.top - w.low) * k) / rows,
        thick = k % rows ? 0.018 : 0.05;
      bar(w.at - w.half, w.at + w.half, up - thick, up + thick, 0.05);
    }
    return;
  }
  if (large) {
    for (const s of [-w.half + EDGE, 0, w.half - EDGE]) bar(w.at + s - EDGE, w.at + s + EDGE, w.low, w.top, 0.08);
    for (const up of [w.low + EDGE, w.top - EDGE]) bar(w.at - w.half, w.at + w.half, up - EDGE, up + EDGE, 0.08);
    return;
  }
  const slim = w.half < SLIM,
    cell = w.half > 2 ? 0.73 : slim ? 0.55 : 0.4,
    posts = w.half > 2 ? [-w.half * 0.37, w.half * 0.37] : [0];
  if (!slim)
    for (let s = cell / 2; s < w.half - 0.1; s += cell)
      for (const k of [-1, 1]) {
        const top = w.round ? spring + Math.sqrt(Math.max(0, w.half ** 2 - s ** 2)) : w.top;
        bar(w.at + k * s - 0.02, w.at + k * s + 0.02, w.low, top, 0.05);
      }
  for (let up = w.low + cell; up < w.top - 0.15; up += cell)
    bar(w.at - wide(up), w.at + wide(up), up - 0.02, up + 0.02, 0.05);
  for (const s of posts) {
    const thick = slim ? 0.03 : 0.13;
    bar(
      w.at + s - thick,
      w.at + s + thick,
      w.low,
      w.round ? spring + Math.sqrt(w.half ** 2 - s ** 2) : w.top,
      slim ? 0.07 : 0.12,
    );
  }
  bar(w.at - w.half, w.at + w.half, w.low, w.low + (slim ? 0.1 : 0.42), 0.14);
};
const beams = (
  kit: Kit,
  r: Room,
  z: number,
  { across, along, deep, gilt, sky }: Extract<Room["ceiling"], { kind: "beams" }>,
): void => {
  const [x0, y0, x1, y1] = r.box,
    low = z + r.high - deep,
    top = z + r.high,
    m = gilt ? kit.metal : kit.trim,
    wide = 0.55;
  m.quad(
    [
      [x0, y0, top],
      [x1, y0, top],
      [x1, y1, top],
      [x0, y1, top],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    GREY(0.94),
  );
  for (let k = 0; k <= across; k += 1) {
    const x = x0 + ((x1 - x0) * k) / across;
    m.box([x, y0, x, y1], low, top, wide, GREY(1.02));
  }
  for (let k = 0; k <= along; k += 1) {
    const y = y0 + ((y1 - y0) * k) / along;
    m.box([x0, y, x1, y], low + 0.01, top, wide, GREY(1.02));
  }
  for (let i = 0; i < across; i += 1)
    for (let j = 0; j < along; j += 1) {
      const a = x0 + ((x1 - x0) * i) / across + wide / 2,
        b = x0 + ((x1 - x0) * (i + 1)) / across - wide / 2,
        c = y0 + ((y1 - y0) * j) / along + wide / 2,
        d = y0 + ((y1 - y0) * (j + 1)) / along - wide / 2;
      if (sky && Math.abs(i - (across - 1) / 2) < sky[0] / 2 && Math.abs(j - (along - 1) / 2) < sky[1] / 2) {
        kit.glass.quad(
          [
            [a, c, top - 0.03],
            [b, c, top - 0.03],
            [b, d, top - 0.03],
            [a, d, top - 0.03],
          ],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          GREY(1),
        );
        for (const u of [1 / 3, 2 / 3]) {
          kit.metal.box([a + (b - a) * u, c, a + (b - a) * u, d], top - 0.12, top - 0.04, 0.05, GREY(0.4));
          kit.metal.box([a, c + (d - c) * u, b, c + (d - c) * u], top - 0.12, top - 0.04, 0.05, GREY(0.4));
        }
      }
      m.course(
        [
          [a, c],
          [a, d],
          [b, d],
          [b, c],
        ],
        [
          [0, low + 0.08],
          [0.05, low + 0.1],
          [0.07, low + 0.2],
          [0.16, low + 0.3],
          [0.2, top - 0.06],
          [0.34, top - 0.02],
        ],
        [0.62, 0.42, 0.3],
        true,
      );
    }
};
const tray = (kit: Kit, { box: [x0, y0, x1, y1], high }: Room, z: number, border: number, deep: number): void => {
  const low = z + high,
    a = x0 + border,
    b = y0 + border,
    c = x1 - border,
    d = y1 - border,
    flat = (p: Box, up: number, tint: Tint): void => {
      kit.trim.quad(
        [
          [p[0], p[1], up],
          [p[2], p[1], up],
          [p[2], p[3], up],
          [p[0], p[3], up],
        ],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        tint,
      );
    };
  for (const p of [
    [x0, y0, x1, b],
    [x0, d, x1, y1],
    [x0, b, a, d],
    [c, b, x1, d],
  ] as Box[])
    flat(p, low, GREY(0.93));
  flat([a, b, c, d], low + deep, GREY(1.02));
  kit.metal.course(
    [
      [a, b],
      [a, d],
      [c, d],
      [c, b],
    ],
    [
      [-0.16, low],
      [-0.16, low - 0.05],
      [0.02, low - 0.05],
      [0.04, low + 0.06],
      [0.04, low + deep * 0.7],
      [0.14, low + deep],
    ],
    GREY(0.75),
    true,
  );
  kit.metal.course(
    [
      [x0, y0],
      [x0, y1],
      [x1, y1],
      [x1, y0],
    ],
    [
      [0, low - 0.22],
      [0.05, low - 0.2],
      [0.05, low - 0.08],
      [0.1, low],
    ],
    GREY(0.75),
    true,
  );
};
const ceil = (kit: Kit, r: Room, z: number): void => {
  const {
    ceiling: c,
    box: [x0, y0, x1, y1],
  } = r;
  if (c.kind === "barrel") {
    barrel(kit.vault, r.box, z, c, GREY(1));
    return;
  }
  if (c.kind === "beams") {
    beams(kit, r, z, c);
    return;
  }
  if (c.kind === "tent") {
    tent(kit, r.box, sidesOf(r), z, c.low, r.high);
    return;
  }
  if (c.kind === "glass") {
    glasshouse(kit, r.box, sidesOf(r), z, c.low, r.high, c.bay);
    return;
  }
  if (c.kind === "trusses") {
    trusses(kit, r.box, z, c.low, r.high, c.bays);
    return;
  }
  if (c.kind === "girders") {
    girders(kit, r.box, z, r.high, c as Parameters<typeof girders>[4]);
    return;
  }
  if (c.kind === "arches") {
    arches(kit, r.box, z, c);
    return;
  }
  if (c.kind === "tray") {
    tray(kit, r, z, c.border, c.deep);
    return;
  }
  if (c.kind !== "flat" && c.kind !== "arc") return;
  if (c.kind === "flat") {
    kit.trim.quad(
      [
        [x0, y0, z + r.high],
        [x1, y0, z + r.high],
        [x1, y1, z + r.high],
        [x0, y1, z + r.high],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      GREY(0.95),
    );
    return;
  }
  const wide = y1 - y0,
    up = (k: number): number => arcAt(c.spring, r.high, wide, wide * (k / CURVE - 0.5));
  kit.trim.sheet(
    [x0, x1].map((x) =>
      Array.from({ length: CURVE + 1 }, (_, k) => [x, y0 + (wide * k) / CURVE, z + up(k)] as const).map(
        ([a, b, h]): [number, number, number] => [a, b, h],
      ),
    ),
    GREY(0.95),
  );
  for (let n = 0; n < c.ribs; n += 1) {
    const x = x0 + ((x1 - x0) * (n + 0.5)) / c.ribs;
    for (let k = 1; k <= CURVE; k += 1) {
      const a = y0 + (wide * (k - 1)) / CURVE,
        b = y0 + (wide * k) / CURVE;
      kit.wood.box([x, a, x, b], z + up(k - 1) - 0.32, z + up(k - 1), 0.34, GREY(0.8), 0, 1, up(k) - up(k - 1));
    }
  }
};
const wallsUp = function* (kit: Kit, h: Shape, r: Room): Generator<"more", void> {
  const z = heightOf(h, r.level),
    open = through(h, r.level),
    vault = vaultOf(r);
  for (const [n, wall] of sidesOf(r).entries()) {
    const side = r.sides === 4 ? SIDES[n] : undefined,
      doors = holesOf(h, r, wall),
      flip = side === "back" || side === "left",
      panes = h.windows.filter((w) => w.room === r.id && w.side === side),
      glass = panes.map((w): Hole => {
        const own = side === "front" || side === "back" ? w.at - r.box[0] : w.at - r.box[1],
          long = longOf(wall);
        return {
          at: flip ? long - own : own,
          half: w.half,
          low: w.sill,
          top: w.sill + w.straight + (w.round ? w.half : 0),
          round: w.round,
        };
      });
    const outline = cutFoot(topOf(r, side, wall), doors),
      upper = upperOf(h, r, wall),
      holes = [...glass.map(outlineOf), ...upper];
    const panel = r.walls === "plaster" ? r.panel : r.walls === "wood" && !r.panel && r.high > PANEL + 1 ? PANEL : 0;
    if (panel) {
      const long = longOf(wall),
        over: "trim" | "stone" = r.walls === "plaster" ? "trim" : "stone",
        tall = doors.filter((d) => d.top > panel),
        lower = doors.filter((d) => d.top <= panel).map((d) => ({ ...d, top: Math.min(d.top, panel - 0.02) })),
        through = glass.filter((w) => w.low < panel),
        whole = [...glass.filter((w) => w.low >= panel).map(outlineOf), ...upper],
        pieces = beside(
          [0, 0, long, 0],
          tall.map((d): Point => [d.at - d.half, d.at + d.half]).sort((a, b) => a[0] - b[0]),
        );
      for (const [a, , b] of pieces)
        kit.wood.face(
          wall,
          z,
          cutFoot(
            cutTop(a, b, panel, through),
            lower.filter((d) => d.at > a && d.at < b),
          ),
          [],
          GREY(1),
        );
      kit[over].face(
        wall,
        z,
        cutFoot(
          [[0, panel], [long, panel], ...topOf(r, side, wall).slice(2)],
          [...tall, ...through].map((d) => ({ ...d, low: panel })),
        ),
        whole,
        GREY(1.02),
      );
      if (r.walls === "plaster")
        for (const [a, , b] of beside(
          [0, 0, long, 0],
          [...tall, ...through].map((d): Point => [d.at - d.half, d.at + d.half]).sort((p, q) => p[0] - q[0]),
        ))
          kit.wood.course(
            [b, a].map(
              (s): Point => [wall[0] + ((wall[2] - wall[0]) * s) / long, wall[1] + ((wall[3] - wall[1]) * s) / long],
            ),
            [
              [0, z + panel - 0.14],
              [0.05, z + panel - 0.12],
              [0.07, z + panel - 0.02],
              [0.07, z + panel],
              [0, z + panel + 0.01],
            ],
            GREY(0.85),
          );
    } else
      kit[r.walls === "plaster" ? "trim" : r.walls === "cloth" ? "vault" : r.walls].face(
        wall,
        z,
        outline,
        holes,
        GREY(1),
      );
    for (const [k, w] of glass.entries()) {
      if (panes[k].clear && !panes[k].large) clear(kit, wall, z, w, h.lined);
      else glaze(kit, wall, z, w, h.lined, panes[k].large, panes[k].clear, panes[k].sheets);
      if (panes[k].stained) stain(kit, wall, z, w);
      yield "more";
    }
    const back = (w: Segment): Point[] => [
      [w[2], w[3]],
      [w[0], w[1]],
    ];
    for (const w of beside(wall, gaps(wall, open)))
      kit[r.walls === "stone" ? "trim" : "wood"].course(back(w), lifted(FOOT, z, r.foot / 0.3), GREY(0.72));
    for (const up of r.courses) teeth(kit.trim, [wall[2], wall[3], wall[0], wall[1]], z + up, GREY(1.03));
    if (vault && (side === "left" || side === "right")) {
      const [x] = wall,
        out = side === "left" ? 1 : -1,
        deep = Math.min(...vault.bays.map((b) => Math.abs(x - b.at) - b.radius)) + 0.02;
      for (const y of [r.box[1], r.box[3]]) {
        const inward = y === r.box[1] ? 1 : -1,
          half = (r.box[3] - r.box[1]) / 2;
        kit.trim.box(
          [x, y + (inward * (half - vault.radius)) / 2, x + out * deep, y + (inward * (half - vault.radius)) / 2],
          z + vault.spring - 0.9,
          z + vault.spring,
          half - vault.radius,
          GREY(1),
        );
      }
    }
    yield "more";
  }
  if (r.sides !== 4) return;
  const [a, b, c, d] = edgesOf(r.box).map(([x, y]): Point => [x, y]);
  for (const up of r.courses) kit.trim.course([a, d, c, b], lifted(CORNICE, z + up), GREY(1), true);
};
/** One leaf of a capital: a strip that climbs the bell and bends out at its tip. */
const leafUp = (
  m: Mason,
  [x, y]: Point,
  z: number,
  turn: number,
  r: number,
  high: number,
  wide: number,
  tint: Tint,
): void => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    steps = [
      [0, 0, 0.8],
      [0.02, 0.4, 1],
      [0.05, 0.75, 0.9],
      [0.14, 0.97, 0.7],
      [0.23, 0.95, 0.45],
      [0.25, 0.82, 0.1],
    ];
  m.sheet(
    steps.map(([out, up, w]) =>
      [-1, -0.4, 0, 0.4, 1].map((k): [number, number, number] => {
        const a = r + out * wide * 1.6 + (k ? -0.02 : 0.035),
          b = (k * w * wide) / 2;
        return [x + c * a - s * b, y + s * a + c * b, z + up * high];
      }),
    ),
    tint,
  );
};
const columns = (kit: Kit, h: Shape): void => {
  for (const col of h.columns)
    for (const at of col.at) {
      const z = heightOf(h, col.level),
        m = kit.trim,
        r = col.thick / 2,
        room = h.rooms.find(
          (q) => q.level === col.level && at[0] > q.box[0] && at[0] < q.box[2] && at[1] > q.box[1] && at[1] < q.box[3],
        );
      if (!room) throw new Error(`a column stands in no room: ${at}`);
      const mid = (room.box[1] + room.box[3]) / 2,
        inward = at[1] < mid ? 1 : -1,
        wall = inward > 0 ? room.box[1] : room.box[3],
        cap = r * 2.35,
        shaft = col.high - cap,
        square = (half: number): Point[] => [
          [at[0] - half, at[1] - half],
          [at[0] + half, at[1] - half],
          [at[0] + half, at[1] + half],
          [at[0] - half, at[1] + half],
        ];
      m.block(at, 0, [-r * 1.32, r * 1.32], [-r * 1.32, r * 1.32], [z, z + col.base], GREY(0.92));
      m.course(
        square(r * 1.32),
        [
          [0.1, z],
          [0.1, z + 0.24],
          [0.03, z + 0.34],
          [0, z + 0.36],
        ],
        GREY(0.85),
        true,
      );
      m.course(
        square(r * 1.32),
        [
          [0, z + col.base - 0.2],
          [0.07, z + col.base - 0.12],
          [0.1, z + col.base - 0.04],
          [0.1, z + col.base],
          [-r, z + col.base],
        ],
        GREY(1),
        true,
      );
      m.turned(
        at,
        z + col.base,
        [
          [r * 1.3, 0],
          [r * 1.34, 0.08],
          [r * 1.3, 0.17],
          [r * 1.12, 0.2],
          [r * 1.1, 0.27],
          [r * 1.2, 0.32],
          [r * 1.18, 0.4],
          [r * 1.02, 0.44],
        ],
        GREY(1),
        32,
      );
      m.turned(
        at,
        z + col.base,
        [
          [r * 0.99, 0.44],
          ...[0.1, 0.34, 0.6, 0.85, 1].map(
            (u): Side => [r * (1 - 0.14 * u ** 1.7), 0.44 + (shaft - col.base - 0.44) * u],
          ),
        ],
        GREY(1),
        24,
        20,
      );
      m.turned(
        at,
        z + shaft,
        [
          [r * 0.9, -0.02],
          [r * 0.96, 0.04],
          [r * 0.9, 0.1],
          [r * 0.84, 0.12],
          [r * 0.86, cap * 0.55],
          [r * 1.02, cap * 0.8],
          [r * 1.12, cap * 0.88],
        ],
        GREY(0.8),
        24,
      );
      for (const [n, up, tall, wide, off] of [
        [8, 0.1, 0.42, r * 0.62, 0],
        [8, 0.14, 0.68, r * 0.62, 0.5],
      ] as const)
        for (let k = 0; k < n; k += 1)
          leafUp(m, at, z + shaft + up, ((k + off) * 2 * Math.PI) / n, r * 0.87, cap * tall, wide, GREY(1.04));
      for (let k = 0; k < 4; k += 1) {
        const a = Math.PI / 4 + (k * Math.PI) / 2,
          x = at[0] + Math.cos(a) * r * 1.36,
          y = at[1] + Math.sin(a) * r * 1.36;
        m.block([x, y], a, [-0.13, 0.13], [-0.09, 0.09], [z + shaft + cap * 0.68, z + shaft + cap * 0.9], GREY(1.04));
        m.block([x, y], a, [-0.3, 0.02], [-0.05, 0.05], [z + shaft + cap * 0.5, z + shaft + cap * 0.74], GREY(0.95));
      }
      m.block(
        at,
        0,
        [-r * 1.36, r * 1.36],
        [-r * 1.36, r * 1.36],
        [z + col.high - cap * 0.1, z + col.high],
        GREY(1.04),
      );
      const { wide, deep, high } = col.block,
        half = wide / 2,
        front = wall + inward * deep,
        low = z + col.high,
        ring: Point[] =
          inward > 0
            ? [
                [at[0] + half, wall],
                [at[0] + half, front],
                [at[0] - half, front],
                [at[0] - half, wall],
              ]
            : [
                [at[0] - half, wall],
                [at[0] - half, front],
                [at[0] + half, front],
                [at[0] + half, wall],
              ];
      m.box([at[0], wall, at[0], front], low, low + high, wide, GREY(0.98));
      m.course(ring, lifted(CORNICE, low + high, high / 1.72), GREY(1));
      for (let k = 1; k < ring.length; k += 1) teeth(m, [...ring[k - 1], ...ring[k]], low + high, GREY(1.05));
      m.box([at[0], wall, at[0], wall + inward * 0.16], z, low, wide * 0.62, GREY(0.97));
    }
};
const stairsUp = (kit: Kit, h: Shape): void => {
  for (const s of h.stairs) {
    if (s.rail) continue;
    const [low, top] = s.levels.map((l) => heightOf(h, l)),
      rise = (top - low) / s.steps,
      across = s.up === "front" || s.up === "back",
      [x0, y0, x1, y1] = s.box,
      sign = s.up === "back" || s.up === "right" ? 1 : -1,
      start = across ? (sign > 0 ? y0 : y1) : sign > 0 ? x0 : x1,
      run = ((across ? y1 - y0 : x1 - x0) / s.steps) * sign,
      roof = top + s.high;
    for (let k = 0; k < s.steps; k += 1) {
      const a = start + run * k,
        b = a + run,
        z = low + rise * (k + 1),
        spot = (w: number, d: number, up: number): [number, number, number] =>
          across ? [x0 + (x1 - x0) * w, d, up] : [d, y0 + (y1 - y0) * w, up],
        wide = across ? x1 - x0 : y1 - y0;
      kit.stone.quad(
        [spot(0, a, z), spot(1, a, z), spot(1, b, z), spot(0, b, z)],
        [
          [0, a],
          [wide, a],
          [wide, b],
          [0, b],
        ],
        GREY(1.02),
      );
      kit.stone.quad(
        [spot(0, a, z - rise), spot(1, a, z - rise), spot(1, a, z), spot(0, a, z)],
        [
          [0, 0],
          [wide, 0],
          [wide, rise],
          [0, rise],
        ],
        GREY(0.72),
      );
    }
    edgesOf(s.box).forEach((wall, n) => {
      const side = SIDES[n],
        long = longOf(wall),
        foot = s.up === side;
      if (foot) return;
      const doors =
        ({ front: "back", back: "front", left: "right", right: "left" } as const)[s.up] === side
          ? h.ways
              .filter((w) => w.level === s.levels[0])
              .flatMap((w) =>
                gaps(wall, [w.box]).map(
                  ([a, b]): Hole => ({
                    at: (a + b) / 2,
                    half: (b - a) / 2,
                    low: 0,
                    top: w.high,
                    round: w.round,
                    pointed: w.pointed,
                  }),
                ),
              )
          : [];
      kit.stone.face(
        wall,
        low,
        cutFoot(
          [
            [0, 0],
            [long, 0],
            [long, roof - low],
            [0, roof - low],
          ],
          doors,
        ),
        [],
        GREY(0.97),
      );
    });
    kit.trim.quad(
      [
        [x0, y0, roof],
        [x1, y0, roof],
        [x1, y1, roof],
        [x0, y1, roof],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      GREY(0.9),
    );
  }
};
const waysUp = (kit: Kit, h: Shape): void => {
  const all = [...h.ways, ...doorsOf(h).map((d) => ({ ...d, level: h.door.level, round: false }))];
  for (const w of all) {
    const [x0, y0, x1, y1] = w.box,
      z = heightOf(h, w.level),
      deep = [...h.rooms, ...all].some(
        (r) =>
          r.level === w.level &&
          (Math.abs(r.box[3] - y0) < 0.1 || Math.abs(r.box[1] - y1) < 0.1) &&
          r.box[0] < (x0 + x1) / 2 &&
          r.box[2] > (x0 + x1) / 2,
      ),
      wall: Segment = deep ? [x0, y1, x1, y1] : [x0, y1, x0, y0],
      long = longOf(wall),
      thick = deep ? y1 - y0 : x1 - x0;
    kit[h.lined].reveal(
      deep ? wall : [x1, y0, x1, y1],
      z,
      { at: long / 2, half: long / 2, low: 0, top: w.high, round: w.round, pointed: "pointed" in w && w.pointed },
      deep ? thick : -thick,
      GREY(0.88),
    );
    kit.marble.quad(
      [
        [x0, y0, z],
        [x1, y0, z],
        [x1, y1, z],
        [x0, y1, z],
      ],
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ],
      GREY(0.8),
    );
  }
};
/** What a room is built with: one with its own colour has it on its carpet and its seats. */
const dressed = (kit: Kit, r: Room | undefined): Kit =>
  r?.dress ? { ...kit, cloth: kit[r.dress], carpet: kit[r.dress] } : kit;
const holding = (h: Shape, { level, at: [x, y] }: Laid): Room | undefined =>
  h.rooms.find(({ level: own, box: [x0, y0, x1, y1] }) => own === level && x >= x0 && x <= x1 && y >= y0 && y <= y1);
/** Builds a hall in its own frame, a part at a time. */
export const raise = function* (kit: Kit, h: Shape, things: readonly Laid[]): Generator<"more" | "frame", void> {
  for (const r of h.rooms) {
    const own = dressed(kit, r);
    const z = heightOf(h, r.level),
      [x0, y0, x1, y1] = r.box;
    if (r.sides === 4)
      own[r.floor].quad(
        [
          [x0, y0, z],
          [x1, y0, z],
          [x1, y1, z],
          [x0, y1, z],
        ],
        [
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
        ],
        GREY(1),
      );
    else {
      const ring = sidesOf(r),
        mid: Point = [(x0 + x1) / 2, (y0 + y1) / 2];
      for (let k = 0; k < ring.length; k += 2) {
        const [ax, ay, bx, by] = ring[k],
          [, , cx, cy] = ring[k + 1],
          all: Point[] = [mid, [ax, ay], [bx, by], [cx, cy]];
        kit[r.floor].quad(
          all.map(([x, y]): [number, number, number] => [x, y, z]) as Parameters<Mason["quad"]>[0],
          all as Parameters<Mason["quad"]>[1],
          GREY(1),
        );
      }
    }
    yield* wallsUp(kit, h, r);
    yield "frame";
    if (r.ceiling.kind === "nave")
      yield* nave(
        kit,
        r,
        z,
        r.ceiling,
        h.ways.filter((w) => w.level === r.level),
      );
    else if (r.ceiling.kind === "fan") yield* fan(kit, r, z, r.ceiling);
    else if (r.ceiling.kind === "dome") yield* dome(kit, r, z, r.ceiling);
    else ceil(kit, r, z);
    yield "frame";
  }
  if (h.yard) yield* yardUp(kit, h.yard);
  columns(kit, h);
  yield "frame";
  stairsUp(kit, h);
  yield "more";
  waysUp(kit, h);
  yield "more";
  shaftUp(kit, h);
  yield "frame";
  decksUp(kit, h);
  yield "more";
  flightsUp(kit, h);
  yield "more";
  lightsUp(kit, h);
  yield "frame";
  for (const [k, t] of things.entries()) {
    fit(dressed(kit, holding(h, t)), t, heightOf(h, t.level) + t.up + (t.kind === "lantern" ? (t.size[2] ?? 4) : 0));
    yield k % 12 === 11 ? "frame" : "more";
  }
};
/** Dark seams where the walls meet the floor and under the furniture: a strip with its two ends, and how dark it is at each. */
export const seams = (h: Shape, things: readonly Laid[]): { at: number[]; ink: number[]; index: number[] } => {
  const at: number[] = [],
    ink: number[] = [],
    index: number[] = [],
    strip = (p: readonly (readonly [number, number, number, number])[]): void => {
      const o = at.length / 3;
      for (const [x, y, z, dark] of p) {
        at.push(x, z + 0.012, -y);
        ink.push(0.05, 0.035, 0.025, dark);
      }
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
  for (const r of h.rooms) {
    const z = heightOf(h, r.level);
    for (const w of sidesOf(r))
      for (const [ax, ay, bx, by] of beside(w, gaps(w, through(h, r.level)))) {
        const l = Math.hypot(bx - ax, by - ay),
          nx = -(by - ay) / l,
          ny = (bx - ax) / l,
          out = 1.1;
        strip([
          [ax, ay, z, 0.42],
          [bx, by, z, 0.42],
          [bx + nx * out, by + ny * out, z, 0],
          [ax + nx * out, ay + ny * out, z, 0],
        ]);
      }
  }
  const round = ([x, y]: Point, z: number, r: number, more: number): void => {
    const n = 14;
    for (let k = 0; k < n; k += 1) {
      const a = (2 * Math.PI * k) / n,
        b = (2 * Math.PI * (k + 1)) / n;
      strip([
        [x, y, z, 0.5],
        [x + r * Math.cos(a), y + r * Math.sin(a), z, 0.42],
        [x + r * Math.cos(b), y + r * Math.sin(b), z, 0.42],
        [x, y, z, 0.5],
      ]);
      strip([
        [x + r * Math.cos(a), y + r * Math.sin(a), z, 0.42],
        [x + (r + more) * Math.cos(a), y + (r + more) * Math.sin(a), z, 0],
        [x + (r + more) * Math.cos(b), y + (r + more) * Math.sin(b), z, 0],
        [x + r * Math.cos(b), y + r * Math.sin(b), z, 0.42],
      ]);
    }
  };
  for (const c of h.columns) for (const p of c.at) round(p, heightOf(h, c.level), c.thick * 0.75, 0.7);
  for (const t of things) {
    if (hangs(t)) continue;
    const c = Math.cos(t.turn),
      s = Math.sin(t.turn),
      z = heightOf(h, t.level),
      p = (a: number, b: number, dark: number): readonly [number, number, number, number] => [
        t.at[0] + c * a - s * b,
        t.at[1] + s * a + c * b,
        z,
        dark,
      ],
      a = t.deep / 2 - 0.1,
      b = t.wide / 2 - 0.1,
      m = 0.35;
    strip([p(-a, -b, 0.45), p(a, -b, 0.45), p(a, b, 0.45), p(-a, b, 0.45)]);
    strip([p(-a, -b, 0.45), p(a, -b, 0.45), p(a + m, -b - m, 0), p(-a - m, -b - m, 0)]);
    strip([p(-a, b, 0.45), p(a, b, 0.45), p(a + m, b + m, 0), p(-a - m, b + m, 0)]);
    strip([p(-a, -b, 0.45), p(-a, b, 0.45), p(-a - m, b + m, 0), p(-a - m, -b - m, 0)]);
    strip([p(a, -b, 0.45), p(a, b, 0.45), p(a + m, b + m, 0), p(a + m, -b - m, 0)]);
  }
  return { at, ink, index };
};
