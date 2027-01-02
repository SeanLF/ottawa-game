import { z } from "zod";
import { among, pick } from "../../../base/city-styles/city.ts";
import { STYLES } from "../../../base/contracts/city.ts";
import coats from "./coats.json" with { type: "json" };
import type { Door, Plan, Plate, Point, Ramp, Room, Segment, Slab, Story } from "./plan.ts";
import { SORTS, stocked } from "./stalls.ts";

const metre = z.number(),
  pair = z.tuple([metre, metre]),
  box = z.tuple([metre, metre, metre, metre]),
  tone = z.string().regex(/^#[\da-f]{6}$/),
  side = z.enum(["front", "back", "left", "right"]),
  act = z.enum(["stand", "talk", "hear", "phone", "sit"]);
const only = z.array(z.enum(STYLES)).optional();
const during = z.string().optional();
const bay = z.strictObject({ at: metre, radius: metre });
const ceiling = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("flat") }),
  z.strictObject({
    kind: z.literal("beams"),
    across: z.int(),
    along: z.int(),
    deep: metre,
    gilt: z.boolean().default(false),
    sky: pair.optional(),
  }),
  z.strictObject({ kind: z.literal("barrel"), radius: metre, spring: metre, bays: z.array(bay) }),
  z.strictObject({ kind: z.literal("tray"), border: metre, deep: metre }),
  z.strictObject({ kind: z.literal("nave"), half: metre, low: metre, spring: metre, side: metre, bays: z.int() }),
  z.strictObject({ kind: z.literal("fan"), inner: metre, low: metre, spring: metre, core: metre, reach: metre }),
  z.strictObject({
    kind: z.literal("dome"),
    floors: z.array(metre),
    front: metre,
    sill: metre,
    spring: metre,
    side: metre,
    ring: metre,
    rim: metre,
  }),
  z.strictObject({ kind: z.literal("tent"), low: metre }),
  z.strictObject({ kind: z.literal("glass"), low: metre, bay: metre }),
  z.strictObject({ kind: z.literal("trusses"), low: metre, bays: z.int() }),
  z.strictObject({
    kind: z.literal("girders"),
    low: metre,
    step: metre,
    across: z.array(metre),
    along: z.array(metre),
    light: metre,
    lights: z.array(pair),
  }),
  z.strictObject({
    kind: z.literal("arches"),
    line: z.array(pair).min(2),
    crest: z.array(pair).min(2),
    chord: z.array(pair).min(2),
    at: z.array(metre),
    pane: metre,
  }),
  z.strictObject({ kind: z.literal("open") }),
  z.strictObject({ kind: z.literal("arc"), spring: metre, ribs: z.int() }),
]);
const room = z.strictObject({
  id: z.string(),
  name: z.string(),
  level: z.int(),
  box,
  sides: z.int().default(4),
  high: metre,
  walls: z.enum(["stone", "wood", "plaster", "cloth"]),
  panel: metre.default(0),
  floor: z.enum(["marble", "carpet", "wood"]),
  ceiling,
  courses: z.array(metre).default([]),
  foot: metre.default(0.3),
  dress: z.enum(["moss", "ruby"]).optional(),
  stand: z
    .strictObject({
      at: pair,
      turn: metre,
      tilt: z.number().min(-0.4).max(0.4).default(0),
    })
    .optional(),
});
const way = z.strictObject({
  box,
  level: z.int(),
  high: metre,
  round: z.boolean().default(false),
  pointed: z.boolean().default(false),
});
const RAILS = z.enum(["iron", "glass"]);
const stair = z.strictObject({
  box,
  levels: pair,
  up: side,
  steps: z.int(),
  high: metre,
  rail: RAILS.optional(),
});
const deck = z.strictObject({
  name: z.string(),
  room: z.string(),
  level: z.int(),
  boxes: z.array(box).min(1),
  rail: RAILS,
  thick: metre.default(0.34),
  vaults: z.strictObject({ bay: metre, rise: metre }).optional(),
});
const light = z.strictObject({
  box,
  from: metre,
  to: metre,
  panes: z.int(),
});
const window = z.strictObject({
  room: z.string(),
  side,
  at: metre,
  sill: metre,
  half: metre,
  straight: metre,
  round: z.boolean().default(true),
  clear: z.boolean().default(false),
  large: z.boolean().default(false),
  stained: z.boolean().default(false),
  sheets: pair.optional(),
});
const column = z.strictObject({
  level: z.int(),
  at: z.array(pair),
  base: metre,
  high: metre,
  thick: metre,
  block: z.strictObject({
    wide: metre,
    deep: metre,
    high: metre,
  }),
});
const yard = z.strictObject({
  box,
  over: box,
  foot: metre,
  eaves: metre,
  ridge: metre,
  back: metre,
  rim: metre,
  crown: metre,
  windows: z.array(z.strictObject({ side, at: metre, sill: metre, half: metre, straight: metre })),
  dormers: z.array(z.strictObject({ side, at: metre })),
  gables: z.array(z.strictObject({ side, at: metre })),
  trees: z.array(pair),
  fork: metre,
  reach: metre,
});
const thing = z.strictObject({
  kind: z.string(),
  level: z.int(),
  at: pair,
  turn: metre.default(0),
  step: pair.default([0, 0]),
  count: z.int().default(1),
  up: metre.default(0),
  size: z.array(metre).default([]),
  picture: z.string().optional(),
  in: only,
  use: during,
});
const words = { en: z.string().min(1), fr: z.string().min(1) };
const stop = z.strictObject({ level: z.int(), at: pair, shows: z.int(), says: z.string() });
const lift = z.strictObject({
  half: metre,
  door: z.strictObject({ half: metre, high: metre, deep: metre }),
  sign: z.strictObject({ en: z.string(), fr: z.string() }),
  stops: z.tuple([stop, stop]),
  shaft: metre,
});
const look = z.strictObject({
  stone: tone,
  vault: tone,
  trim: tone,
  wood: tone,
  floor: tone,
  metal: tone,
  cloth: tone,
  carpet: tone.optional(),
  moss: tone.default("#4c7a45"),
  ruby: tone.default("#a3202c"),
  lamp: tone,
  warm: metre,
});
const LEAVES = z.enum(["glass", "bronze", "wood", "revolving"]);
const staff = z.strictObject({
  at: pair,
  turn: metre,
  up: metre,
  coat: z.enum(Object.keys(coats) as [keyof typeof coats, ...(keyof typeof coats)[]]).optional(),
});
const forecourt = z.strictObject({
  floor: box,
  slopes: z.array(z.strictObject({ box, down: z.enum(["front", "right"]), falls: pair })),
  tone,
  carpet: z.strictObject({
    half: metre,
    from: metre,
    to: metre,
  }),
  stand: z.strictObject({ at: pair, turn: metre }),
  cars: z.array(z.strictObject({ at: pair, turn: metre, model: z.string(), paint: tone, in: only })),
  arrives: z.array(box),
  lot: z.tuple([metre, metre, metre]),
  back: z.tuple([metre, metre, metre]),
});
const dated = z.tuple([z.int().min(1).max(12), z.int().min(1).max(31)]);
const visits = z.strictObject({
  seasons: z.array(z.strictObject({ from: dated, to: dated, hours: pair, says: z.string() })),
  away: z.partialRecord(z.enum(STYLES), z.string()).default({}),
});
const porch = z
  .strictObject({
    deep: metre,
    half: metre,
    foot: metre,
    bends: z.array(pair).optional(),
  })
  .optional();
export const blueprint = z
  .strictObject({
    id: z.string(),
    name: z.string(),
    at: pair,
    facing: metre,
    street: metre,
    door: z.strictObject({
      to: z.string(),
      level: z.int(),
      open: metre,
      high: metre,
      head: z.enum(["flat", "round", "pointed"]).default("flat"),
      spring: metre.optional(),
      thick: metre,
      leaves: LEAVES.default("glass"),
      porch,
      case: z
        .strictObject({
          wide: metre,
          high: metre,
          deep: metre,
          tone,
          name: z.strictObject(words).optional(),
        })
        .optional(),
    }),
    gates: z
      .array(
        z.strictObject({
          to: z.string(),
          at: pair,
          turn: z.literal([0, 90, 180, 270]),
          open: metre,
          high: metre,
          head: z.enum(["flat", "round", "pointed"]).optional(),
          spring: metre.optional(),
          foot: metre.default(0),
          leaves: LEAVES.optional(),
          porch,
        }),
      )
      .default([]),
    approach: z
      .strictObject({
        floors: z.array(z.strictObject({ box, up: z.tuple([metre, metre, metre]) })),
        walls: z.array(z.strictObject({ line: box, from: metre, high: metre })),
        within: z.boolean().default(false),
        steps: z.array(z.strictObject({ box, from: metre, high: metre })).default([]),
        tone: tone.optional(),
      })
      .optional(),
    under: z.strictObject({ house: z.int(), lid: metre, rim: z.array(pair), piers: z.array(box) }).optional(),
    canopy: z.strictObject({ house: z.int(), lid: metre, eaves: box, body: box, recess: pair }).optional(),
    uses: z.array(z.strictObject({ id: z.string(), months: z.array(z.int().min(1).max(12)).min(1) })).default([]),
    cities: z.array(z.enum(STYLES)).default(["today", "solarpunk", "cyberpunk"]),
    visits: visits.optional(),
    levels: z.array(
      z.strictObject({
        level: z.int(),
        z: metre,
        clear: metre.optional(),
      }),
    ),
    lift: lift.optional(),
    views: z
      .array(
        z.strictObject({
          level: z.int(),
          at: pair,
          turn: z.literal([0, 90, 180, 270]),
          half: metre,
          low: metre,
          high: metre,
          from: box,
          corner: z.boolean().default(false),
        }),
      )
      .default([]),
    rooms: z.array(room),
    ways: z.array(way),
    stairs: z.array(stair),
    decks: z.array(deck).default([]),
    lights: z.array(light).default([]),
    windows: z.array(window),
    columns: z.array(column),
    yard: yard.optional(),
    clad: z
      .strictObject({
        stone: z.enum(["rubble", "ashlar", "bricks"]),
        vault: z.enum(["copper", "books", "stripes", "plaster"]),
        marble: z.enum(["slabs", "bricks"]),
        carpet: z.literal("parquet"),
      })
      .partial()
      .optional(),
    things: z.array(thing),
    people: z.array(
      z.strictObject({
        level: z.int(),
        at: pair,
        turn: metre,
        act,
        up: metre.default(0),
        body: z.string().optional(),
        in: only,
        use: during,
      }),
    ),
    fronts: z.array(staff).default([]),
    forecourt: forecourt.optional(),
    walks: z.array(z.strictObject({ level: z.int(), busy: metre, line: z.array(pair) })),
    sitting: metre,
    cast: z.array(z.string()).default([]),
    lined: z.enum(["stone", "trim", "wood"]).default("stone"),
    leaves: z.boolean().default(true),
    dock: z.strictObject({ level: z.int(), at: pair, turn: metre }).optional(),
    looks: z.strictObject({
      today: look,
      solarpunk: look.optional(),
      cyberpunk: look.optional(),
      old: look.optional(),
    }),
    plants: z.array(
      z.strictObject({
        level: z.int(),
        piece: z.string(),
        at: pair,
        size: metre.default(1),
        r: metre.default(0.5),
        turn: metre.optional(),
        in: only.default(["solarpunk"]),
        use: during,
      }),
    ),
    stalls: z
      .array(
        z.strictObject({
          goods: z.enum(SORTS),
          level: z.int(),
          at: pair,
          turn: metre,
          also: z.array(z.string()).default([]),
          use: during,
          ...words,
        }),
      )
      .default([]),
    boards: z
      .array(
        z.strictObject({
          level: z.int(),
          at: pair,
          turn: metre,
          up: metre,
          wide: metre,
          ...words,
          back: z.strictObject(words),
          use: during,
        }),
      )
      .default([]),
    labels: z
      .array(z.strictObject({ level: z.int(), at: pair, turn: metre, up: metre, wide: metre, use: during, ...words }))
      .default([]),
    departures: z
      .array(
        z.strictObject({
          level: z.int(),
          at: pair,
          turn: metre,
          up: metre,
          wide: metre,
          title: z.strictObject(words),
          column: z.strictObject(words),
          rows: z
            .array(z.strictObject({ time: z.string().regex(/^[012]\d:[0-5]\d$/), to: z.string(), by: z.string() }))
            .min(1),
        }),
      )
      .default([]),
    guides: z
      .array(
        z.strictObject({
          level: z.int(),
          at: pair,
          turn: metre,
          lines: z
            .array(
              z.strictObject({
                ...words,
                to: z.enum(["left", "aside", "ahead", "veer", "right"]),
              }),
            )
            .min(1)
            .max(4),
        }),
      )
      .default([]),
    facts: z.array(z.strictObject({ says: z.string(), from: z.url() })),
    guesses: z.array(z.string()),
  })
  .transform(stocked)
  .transform((h) => ({ ...h, things: [...h.things, ...rounds(h)] }));
export type Blueprint = z.infer<typeof blueprint>;
export type Look = Blueprint["looks"]["today"];
export type Style = (typeof STYLES)[number];
export const useIn = ({ uses }: Pick<Blueprint, "uses">, month: number): string | undefined =>
  uses.find((u) => u.months.includes(month))?.id;
export const monthsOf = ({ uses }: Pick<Blueprint, "uses">): number[] =>
  uses.length ? uses.map((u) => u.months[0]) : [6];
export type Stage = Omit<Blueprint, "looks"> & { look: Look; style: Style };
export const staged = ({ looks, ...h }: Blueprint, style: Style, month = 6): Stage => {
  const now = useIn(h, month),
    here = (t: { in?: readonly Style[]; use?: string }): boolean =>
      (t.in ? among(t.in, style) : true) && (t.use === undefined || t.use === now);
  return {
    ...h,
    style,
    look: pick(looks, style) ?? looks.today,
    things: h.things.filter(here),
    people: h.people.filter(here),
    plants: h.plants.filter(here),
    stalls: h.stalls.filter(here),
    boards: h.boards.filter(here),
    labels: h.labels.filter(here),
  };
};
export type Box = [x0: number, y0: number, x1: number, y1: number];

const TOUCH = 0.05,
  BIG = 40,
  STUB = 0.14,
  SLIT = 0.03;
export const cornersOf = ([x0, y0, x1, y1]: Box): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
export const edgesOf = (b: Box): Segment[] => {
  const c = cornersOf(b);
  return c.map((p, k): Segment => [...p, ...c[(k + 1) % 4]]);
};
export const sidesOf = ({ box, sides }: Pick<Blueprint["rooms"][number], "box" | "sides">): Segment[] => {
  if (sides === 4) return edgesOf(box);
  const [x0, y0, x1, y1] = box,
    r = (x1 - x0) / 2 / Math.cos(Math.PI / sides),
    at = (k: number): Point => {
      const a = -Math.PI / 2 + (Math.PI * (2 * k - 1)) / sides;
      return [(x0 + x1) / 2 + r * Math.cos(a), (y0 + y1) / 2 + r * Math.sin(a)];
    };
  return Array.from({ length: sides }, (_, k): Segment => [...at(k), ...at(k + 1)]);
};
const span = ([ax, ay, bx, by]: Segment, [x0, y0, x1, y1]: Box): Point | null => {
  let from = 0,
    to = 1;
  for (const [a, b, low, high] of [
    [ax, bx, x0 - TOUCH, x1 + TOUCH],
    [ay, by, y0 - TOUCH, y1 + TOUCH],
  ]) {
    const step = b - a;
    if (Math.abs(step) < 1e-9) {
      if (a < low || a > high) return null;
      continue;
    }
    from = Math.max(from, Math.min((low - a) / step, (high - a) / step));
    to = Math.min(to, Math.max((low - a) / step, (high - a) / step));
  }
  return to - from > 0.01 ? [from, to] : null;
};
export const gaps = (wall: Segment, boxes: readonly Box[]): Point[] => {
  const long = Math.hypot(wall[2] - wall[0], wall[3] - wall[1]);
  return boxes
    .flatMap((b) => {
      const s = span(wall, b);
      return s ? [[s[0] ? s[0] * long + TOUCH : 0, s[1] < 1 ? s[1] * long - TOUCH : long] as Point] : [];
    })
    .sort((a, b) => a[0] - b[0]);
};
export const beside = (wall: Segment, open: readonly Point[]): Segment[] => {
  const [ax, ay, bx, by] = wall,
    long = Math.hypot(bx - ax, by - ay),
    at = (s: number): Point => [ax + ((bx - ax) * s) / long, ay + ((by - ay) * s) / long],
    out: Segment[] = [];
  let from = 0;
  for (const [a, b] of [...open, [long, long] as Point]) {
    if (a - from > 0.02) out.push([...at(from), ...at(a)]);
    from = Math.max(from, b);
  }
  return out;
};
export const doorsOf = ({
  door,
  gates,
}: Pick<Blueprint, "door" | "gates">): (Omit<Blueprint["gates"][number], "turn"> & {
  turn: number;
  box: Box;
  head?: Blueprint["door"]["head"];
  spring?: number;
})[] =>
  [
    {
      to: door.to,
      at: [0, 0] as [number, number],
      turn: 90,
      open: door.open,
      high: door.high,
      head: door.head,
      spring: door.spring,
      foot: 0,
      porch: door.porch,
    },
    ...gates,
  ].map((g) => {
    const a = (g.turn * Math.PI) / 180,
      c = Math.round(Math.cos(a)),
      s = Math.round(Math.sin(a)),
      [x, y] = g.at,
      p = [x + c * door.thick, y + s * door.thick],
      w = Math.abs(s) * g.open,
      d = Math.abs(c) * g.open;
    return { ...g, box: [Math.min(x, p[0]) - w, Math.min(y, p[1]) - d, Math.max(x, p[0]) + w, Math.max(y, p[1]) + d] };
  });
type Doors = Pick<Blueprint, "door" | "gates">;
const rounds = ({
  door,
  gates,
}: {
  door: { level: number; to: string; open: number; high: number; thick: number; leaves: string };
  gates: readonly {
    to: string;
    at: [number, number];
    turn: 0 | 90 | 180 | 270;
    open: number;
    high: number;
    foot: number;
    leaves?: string;
  }[];
}): z.infer<typeof thing>[] =>
  [{ at: [0, 0], turn: 90, open: door.open, leaves: door.leaves }, ...gates.map((g) => ({ leaves: door.leaves, ...g }))]
    .filter((d) => d.leaves === "revolving")
    .map((d) => {
      const a = (d.turn * Math.PI) / 180,
        r = d.open - SLIT;
      return {
        kind: "revolving",
        level: door.level,
        at: [d.at[0] + Math.cos(a) * r, d.at[1] + Math.sin(a) * r] as [number, number],
        turn: d.turn,
        step: [0, 0] as [number, number],
        count: 1,
        up: 0,
        size: [2 * r],
      };
    });
export const through = (h: Pick<Blueprint, "ways" | "stairs"> & Doors, level: number): Box[] => [
  ...h.ways.filter((w) => w.level === level).map((w) => w.box),
  ...h.stairs.filter((s) => !s.rail && s.levels.includes(level)).map((s) => s.box),
  ...(h.door.level === level ? doorsOf(h).map((d) => d.box) : []),
];
export const heightOf = (h: Pick<Blueprint, "levels">, level: number): number =>
  h.levels.find((l) => l.level === level)?.z ?? 0;

type Decked = Pick<Blueprint, "rooms" | "decks" | "stairs">;
export const tallOn = ({ rooms, decks }: Decked, level: number): Blueprint["rooms"] =>
  rooms.filter((r) => r.level !== level && decks.some((d) => d.level === level && d.room === r.id));
export const edgesIn = (h: Decked, d: Blueprint["decks"][number]): Segment[] => {
  const room = h.rooms.find((r) => r.id === d.room),
    beyond = [
      ...h.decks.filter((o) => o !== d && o.level === d.level && o.room === d.room).flatMap((o) => o.boxes),
      ...h.stairs.filter((s) => s.rail && s.levels.includes(d.level)).map((s) => s.box),
    ];
  if (!room) throw new Error(`no room ${d.room} round ${d.name}`);
  return d.boxes.flatMap((b) =>
    edgesOf(b)
      .filter((e) => !sidesOf(room).some((w) => lies(e, w)))
      .flatMap((e) => beside(e, gaps(e, [...d.boxes.filter((o) => o !== b), ...beyond])))
      .filter(([ax, ay, bx, by]) => Math.hypot(bx - ax, by - ay) > STUB),
  );
};
export const blockIn = (h: Pick<Blueprint, "rooms">, s: Blueprint["stairs"][number]): boolean =>
  s.rail === "iron" &&
  h.rooms.some(
    ({ level, box: [x0, y0, x1, y1] }) =>
      level === s.levels[0] && s.box[0] >= x0 && s.box[1] >= y0 && s.box[2] <= x1 && s.box[3] <= y1,
  );
const FIRST = 0.7;
export const railKind = (rail: z.infer<typeof RAILS>): "pane" | "iron" => (rail === "glass" ? "pane" : rail);
export const liftOf = (h: Pick<Blueprint, "levels">, { levels: [from, to], steps }: Blueprint["stairs"][number]) =>
  ((heightOf(h, to) - heightOf(h, from)) / steps) * FIRST;
export const placed = ({ at, facing }: Pick<Blueprint, "at" | "facing">) => {
  const a = (facing * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return {
    page: ([x, y]: readonly [number, number]): Point => [at[0] + s * x + c * y, at[1] - c * x + s * y],
    own: (x: number, y: number): Point => {
      const dx = x - at[0],
        dy = y - at[1];
      return [s * dx - c * dy, c * dx + s * dy];
    },
    turn: (degrees: number): number => a - Math.PI / 2 + (degrees * Math.PI) / 180,
  };
};
export const partsOf = <H extends Omit<Blueprint, "looks">>(h: H): H[] =>
  [h.levels.filter((l) => l.clear === undefined), ...h.levels.filter((l) => l.clear !== undefined).map((l) => [l])]
    .filter((levels) => levels.length > 0)
    .map((levels) => {
      const here = (level: number): boolean => levels.some((l) => l.level === level),
        rooms = h.rooms.filter((r) => here(r.level));
      return {
        ...h,
        levels,
        rooms,
        ways: h.ways.filter((w) => here(w.level)),
        stairs: h.stairs.filter((s) => here(s.levels[0])),
        decks: h.decks.filter((d) => here(d.level)),
        lights: here(h.door.level) ? h.lights : [],
        windows: h.windows.filter((w) => rooms.some((r) => r.id === w.room)),
        columns: h.columns.filter((c) => here(c.level)),
        things: h.things.filter((t) => here(t.level)),
        yard: here(h.door.level) ? h.yard : undefined,
      };
    });
const shaftOf = (h: Pick<Blueprint, "lift" | "levels">, level: number): Segment[] => {
  const stop = h.lift?.stops.find((s) => s.level === level);
  if (!h.lift || !stop || h.levels.find((l) => l.level === level)?.clear === undefined) return [];
  const { shaft: r, half, door } = h.lift,
    [x, y] = stop.at;
  return [
    [x - r, y - r, x + r, y - r],
    [x + r, y - r, x + r, y - door.half],
    [x + r, y - door.half, x + half, y - door.half],
    [x + half, y + door.half, x + r, y + door.half],
    [x + r, y + door.half, x + r, y + r],
    [x + r, y + r, x - r, y + r],
    [x - r, y + r, x - r, y - r],
  ];
};
export const gateOf = ({ half, door, stops }: NonNullable<Blueprint["lift"]>, stop: 0 | 1): Segment => {
  const [x, y] = stops[stop].at;
  return [x + half, y - door.half, x + half, y + door.half];
};
export const planOf = (h: Omit<Blueprint, "looks">): Plan => {
  const { page, turn } = placed(h),
    line = ([ax, ay, bx, by]: Segment): Segment => [...page([ax, ay]), ...page([bx, by])],
    ring = (r: Blueprint["rooms"][number]): Plate => ({ outer: sidesOf(r).map(([x, y]) => page([x, y])), holes: [] }),
    plate = (b: Box): Plate => ({ outer: cornersOf(b).map(page), holes: [] }),
    { door } = h;
  const doors = doorsOf(h).map((d, k): Door => {
    const a = (d.turn * Math.PI) / 180,
      out = turn(d.turn + 180);
    return {
      at: page([d.at[0] + Math.cos(a) * door.thick, d.at[1] + Math.sin(a) * door.thick]),
      out: [Math.cos(out), Math.sin(out)],
      level: door.level,
      street: h.street + d.foot,
      to: d.to,
      half: d.open,
      thick: door.thick,
      open: d.open,
      high: d.high,
      head: d.head,
      spring: d.spring,
      run: 1,
      porch: d.porch && {
        ...d.porch,
        ...(!k && h.approach?.within
          ? {
              floors: h.approach.floors.map(({ box: [x0, y0, x1, y1], up }): Slab => ({ box: [x0, y0, x1, y1], up })),
              walls: h.approach.walls.map((w): Segment => [...w.line]),
            }
          : {}),
      },
    };
  });
  const ramps: Ramp[] = h.stairs.map((s) => {
    const {
      box: [x0, y0, x1, y1],
      levels,
      up,
      rail,
    } = s;
    const mx = (x0 + x1) / 2,
      my = (y0 + y1) / 2,
      ends: Record<typeof up, [Point, Point, number]> = {
        front: [[mx, y1], [mx, y0], (x1 - x0) / 2],
        back: [[mx, y0], [mx, y1], (x1 - x0) / 2],
        left: [[x1, my], [x0, my], (y1 - y0) / 2],
        right: [[x0, my], [x1, my], (y1 - y0) / 2],
      },
      [low, high, half] = ends[up];
    return {
      levels: [levels[0], levels[1]],
      low: page(low),
      high: page(high),
      half,
      still: true,
      ...(rail && { free: true, rail: railKind(rail), lift: liftOf(h, s) }),
      ...(blockIn(h, s) && { block: true }),
    };
  });
  const stories: Story[] = h.levels.map(({ level, z: up }) => {
    const rooms = h.rooms.filter((r) => r.level === level),
      decks = h.decks.filter((d) => d.level === level),
      tall = tallOn(h, level),
      ways = h.ways.filter((w) => w.level === level),
      open = through(h, level),
      floor = h.street + up,
      next = [
        ...[...rooms, ...tall].flatMap(sidesOf),
        ...h.stairs.filter((s) => !s.rail && s.levels.includes(level)).flatMap((s) => edgesOf(s.box)),
        ...(door.level === level ? doorsOf(h).flatMap((d) => edgesOf(d.box)) : []),
      ];
    const over = [...rooms.map((r) => r.high), ...tall.map((r) => heightOf(h, r.level) + r.high - up)],
      above = h.levels.filter((l) => l.z > up && h.decks.some((d) => d.level === l.level)).map((l) => l.z - up);
    const shaft = shaftOf(h, level),
      walls = [
        ...[...rooms, ...tall].flatMap((r) => sidesOf(r).flatMap((w) => beside(w, gaps(w, open)))),
        ...ways
          .filter((w) => !shaft.length || !within(rooms, w.box))
          .flatMap((w) => edgesOf(w.box).filter((e) => !next.some((o) => lies(e, o)))),
        ...shaft,
        ...(h.lift?.stops ?? []).flatMap((s, k) => (h.lift && s.level === level ? [gateOf(h.lift, k as 0 | 1)] : [])),
      ];
    return {
      level,
      floor,
      ceiling: floor + Math.min(Math.max(...over), ...above),
      plates: [...rooms.map(ring), ...decks.flatMap((d) => d.boxes.map(plate)), ...ways.map((w) => plate(w.box))],
      over: [],
      holes: [],
      walls: walls.map(line),
      rails: decks.flatMap((d) => edgesIn(h, d)).map(line),
      railed: decks.flatMap((d) => edgesIn(h, d).map(() => railKind(d.rail))),
      rooms: [
        ...decks.map((d): Room => {
          const [x0, y0, x1, y1] = d.boxes[0];
          return {
            name: d.name,
            kind: "hall",
            group: "hall",
            area: d.boxes.reduce((n, [a, b, c, e]) => n + (c - a) * (e - b), 0),
            at: page([(x0 + x1) / 2, (y0 + y1) / 2]),
            floor: d.boxes.map(plate),
            solid: [],
            glass: [],
            front: [],
            door: null,
            shut: false,
          };
        }),
        ...rooms.map((r): Room => {
          const [x0, y0, x1, y1] = r.box;
          return {
            name: r.name,
            kind: "hall",
            group: "hall",
            area: Math.min(BIG, x1 - x0) * Math.min(BIG, y1 - y0),
            at: page([(x0 + x1) / 2, (y0 + y1) / 2]),
            floor: [ring(r)],
            solid: [],
            glass: [],
            front: [],
            door: null,
            shut: false,
          };
        }),
      ],
      ways: h.walks
        .filter((w) => w.level === level)
        .map((w, k) => [1, k * 2, k * 2 + 1, w.busy, ...w.line.flatMap(page)]),
    };
  });
  return {
    name: h.name,
    half: 1.1,
    doors,
    ramps,
    stories,
    outline: [hullOf(h).map(page)],
    look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
  };
};
const within = (rooms: readonly { box: Box }[], [x0, y0, x1, y1]: Box): boolean =>
  rooms.some(({ box: [a, b, c, d] }) => x0 > a && y0 > b && x1 < c && y1 < d);
const lies = ([ax, ay, bx, by]: Segment, [cx, cy, dx, dy]: Segment): boolean => {
  const long = Math.hypot(dx - cx, dy - cy),
    far = (x: number, y: number) => Math.abs((x - cx) * (dy - cy) - (y - cy) * (dx - cx)) / long;
  return far(ax, ay) < TOUCH * 2 && far(bx, by) < TOUCH * 2;
};
const hullOf = (h: Pick<Blueprint, "rooms" | "ways" | "stairs"> & Doors): Point[] => {
  const all = [...h.ways.map((w) => w.box), ...h.stairs.map((s) => s.box), ...doorsOf(h).map((d) => d.box)],
    points = [...h.rooms.flatMap((r) => sidesOf(r).map(([x, y]): Point => [x, y])), ...all.flatMap(cornersOf)].sort(
      (a, b) => a[0] - b[0] || a[1] - b[1],
    ),
    half = (list: Point[]): Point[] => {
      const out: Point[] = [];
      for (const p of list) {
        while (out.length > 1) {
          const [a, b] = out.slice(-2);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
          out.pop();
        }
        out.push(p);
      }
      return out.slice(0, -1);
    };
  return [...half(points), ...half([...points].reverse())];
};
export const apart = (outline: readonly Point[][], x: number, y: number): number => {
  let least = Infinity;
  for (let n = 0; n < outline.length; n += 1) {
    const ring = outline[n];
    let odd = false;
    for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
      const a = ring[j],
        b = ring[k],
        ax = a[0],
        ay = a[1],
        bx = b[0],
        by = b[1],
        dx = bx - ax,
        dy = by - ay,
        u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      if (ay > y !== by > y && x < (dx * (y - ay)) / dy + ax) odd = !odd;
      least = Math.min(least, Math.hypot(ax + dx * u - x, ay + dy * u - y));
    }
    if (odd) return 0;
  }
  return least;
};
