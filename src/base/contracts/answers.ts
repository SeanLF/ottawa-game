import { z } from "zod";
import { KINDS } from "../../interface/hud/finder.ts";
import type { Landmark } from "../../interface/hud/places.ts";
import type { Airport } from "../../life/aircraft/airport-schedule.ts";
import type { Heard } from "../../life/aircraft/index.ts";
import type { Face } from "../../life/people/faces.ts";
import type { Kind, Seats } from "../../life/people/instanced-people.ts";
import type { Section } from "../../life/public-transport/coach.ts";
import type { Answer } from "../../life/public-transport/live-positions.ts";
import type { Raw } from "../../life/public-transport/timetable.ts";
import type { Machine } from "../../life/traffic/snow-plough.ts";
import type { Mark } from "../../place/buildings/building-models/landmarks.ts";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import type { Piece } from "../../place/buildings/interiors/furnish.ts";
import type { Plan } from "../../place/buildings/interiors/plan.ts";
import type { Through } from "../../place/buildings/passages/passage-openings.ts";
import type { Deck } from "../../place/ground/bridges/bridge-decks.ts";
import { unpack } from "../../place/ground/roads/road-markings.ts";
import type { Net } from "../../place/ground/roads/road-network.ts";
import type { Named } from "../../place/ground/roads/street-names.ts";
import type { Stair } from "../../place/ground/stairs/stair-flight.ts";
import type { Dug } from "../../place/ground/underground/passages.ts";
import type { Sands } from "../../place/nature/beach/sand-areas.ts";
import type { Index } from "../../place/nature/distance/far-files.ts";
import type { Entry, Index as Pieces } from "../../place/nature/distance/far-tiles.ts";
import type { Names } from "../../place/nature/yards/yard-data.ts";
import { grid } from "../../place/street/daily-schedule/schedule-schema.ts";
import type { Fences } from "../../place/street/furniture/fences.ts";
import type { Stock } from "../../place/street/furniture/shape-catalogue.ts";
import type { Live } from "../core/calendar.ts";
import type { Frame } from "../core/map-frame.ts";

const number = z.number(),
  text = z.string(),
  point = z.tuple([number, number]),
  segment = z.tuple([number, number, number, number]),
  flag = z.union([z.literal(0), z.literal(1)]);
const HEAD = { way: 9, walk: 4 },
  FLOAT = 4,
  DECK = [8, 9];
const line = (head: number) =>
  z
    .array(number)
    .refine(
      (l) => l.length >= head + 4 && (l.length - head) % 2 === 0,
      `not ${head} numbers and then two or more points`,
    );
const bytes = (code: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
const read = (code: string): Float32Array => new Float32Array(bytes(code).buffer);
const packed = (width: number, ...holes: number[]) =>
  text.superRefine((code, say) => {
    const raw = bytes(code);
    if (raw.length % (width * FLOAT)) {
      say.addIssue({ code: "custom", message: `${raw.length} bytes are not rows of ${width} numbers` });
      return;
    }
    if (new Float32Array(raw.buffer).some((n, k) => !Number.isFinite(n) && !holes.includes(k % width)))
      say.addIssue({ code: "custom", message: "a number is missing" });
  });
const raw = (width: number) => text.refine((code) => bytes(code).length % width === 0, `not rows of ${width} bytes`);
const exactly = (size: number) => text.refine((code) => bytes(code).length === size, `not ${size} bytes`);
const picture = z.templateLiteral(["data:image/", z.enum(["webp", "png"]), ";base64,", z.string()]);
const painted = text.refine(
  (code) =>
    bytes(code).length % 2 === 0 &&
    unpack(code).every(
      (m) =>
        ((m.kind >= 1 && m.kind <= 7) || m.kind === 12) &&
        m.wide > 0 &&
        m.at.length > 1 &&
        m.at.flat().every(Number.isFinite),
    ),
  "road paint that does not read back",
);
const sign: z.ZodType<Sign> = z.tuple([number, number, number, number, number, number, text, text]);

const tile = z
  .looseObject({
    i: z.int(),
    j: z.int(),
    n: z.int().min(2),
    own: z.array(z.int()),
    walls: packed(8),
    feet: packed(2),
    low: packed(1).optional(),
    roofs: packed(9),
    links: packed(9).optional(),
    trees: packed(6),
    sort: packed(1).optional(),
    things: packed(7).optional(),
    paths: packed(10, ...DECK).optional(),
    ground: packed(1),
    levels: packed(1, 0),
    scatter: raw(3).optional(),
    shrubs: raw(9).optional(),
    bush: packed(4).optional(),
    pond: packed(9).optional(),
    pondIndex: packed(1).optional(),
    shore: packed(11).optional(),
    locks: z.array(z.array(number).length(11)).optional(),
    lane: packed(9).optional(),
    grain: number.optional(),
    marks: painted.optional(),
    signs: z.array(sign),
    mask: picture,
    drive: picture,
    pave: picture.optional(),
    solid: exactly(2048),
    tops: exactly(16384),
  })
  .superRefine((d, say) => {
    const bad = (message: string) => {
        say.addIssue({ code: "custom", message });
      },
      walls = read(d.walls),
      roofs = read(d.roofs),
      count = (code: string | undefined) => (code ? read(code).length : 0);
    const owned = (rows: Float32Array, width: number, whose: number) => {
      for (let k = whose; k < rows.length; k += width)
        if (!Number.isInteger(rows[k]) || rows[k] < 0 || rows[k] >= d.own.length) return false;
      return true;
    };
    if (count(d.feet) / 2 !== walls.length / 8) bad("not one foot for each wall");
    if (!owned(walls, 8, 7)) bad("a wall belongs to no building");
    if (!owned(roofs, 9, 8)) bad("a roof belongs to no building");
    if (d.sort && count(d.sort) !== count(d.trees) / 6) bad("not one sort for each tree");
    if (count(d.ground) !== d.n * d.n) bad("the ground is not n by n");
    if (d.levels && count(d.levels) !== d.n * d.n) bad("the levels are not n by n");
    if (new Set(d.own).size !== d.own.length) bad("a building is listed twice");
  });
export type Tile = z.infer<typeof tile>;

const drives: z.ZodType<Net> = z
  .object({
    ways: z.array(line(HEAD.way)).min(1),
    trim: z.array(number),
    lights: z.array(segment),
    stops: z.array(segment).optional(),
    turns: z.array(z.tuple([number, number, z.array(number).min(1)])).optional(),
    shut: z.array(z.tuple([number, number, number, number, number, number, number])).optional(),
  })
  .superRefine((net, say) => {
    if (
      net.turns?.some(
        ([way, end, lanes]) => net.ways[way]?.[end ? 2 : 3] !== lanes.length || lanes.some((t) => t < 0 || t > 7),
      )
    )
      say.addIssue({ code: "custom", message: "turn lanes do not match the lanes that arrive there" });
    if (net.stops?.some(([way, , light]) => !(way in net.ways) || (light !== -1 && !(light in net.lights))))
      say.addIssue({ code: "custom", message: "a stop line belongs to no way or no light" });
    if (net.ways.some(([a, b]) => !(a in net.trim) || !(b in net.trim)))
      say.addIssue({ code: "custom", message: "a way ends at a crossing that does not exist" });
  });
const deck: z.ZodType<Deck> = z
  .object({
    name: text,
    dry: number,
    closed: flag.optional(),
    rings: z.array(z.array(segment)),
    open: z.array(z.tuple([number, number])).optional(),
    spirals: z
      .array(
        z.object({
          id: z.int(),
          x: number,
          y: number,
          inner: number.positive(),
          outer: number.positive(),
          low: number,
          high: number,
          n: z.int().positive(),
          from: number,
          turn: number.positive(),
          flat: number.positive(),
          door: z.tuple([number, number, number, number, number]),
        }),
      )
      .optional(),
    v: z.array(number),
    t: z.array(z.int().min(0)),
    grid: z.object({ x: number, y: number, n: z.int(), z: z.array(number) }),
    roads: z.array(
      z.looseObject({ line: z.array(z.tuple([number, number, number])), wide: number, lanes: number, way: text }),
    ),
    truss: z.array(z.tuple([number, number, number, number, number, number])),
    piers: z.array(z.tuple([number, number, number, number, number, number, number, number.optional()])).optional(),
  })
  .refine(
    (d) => d.t.length % 3 === 0 && d.t.every((k) => k < d.v.length / 4) && d.v.length % 4 === 0,
    "a triangle has a corner that does not exist",
  );
const plate = z.object({ outer: z.array(point), holes: z.array(z.array(point)) }),
  plates = z.array(plate),
  segments = z.array(segment);
const indoor: z.ZodType<Plan> = z.looseObject({
  name: text,
  half: number,
  outline: z.array(z.array(point)),
  doors: z.array(
    z.looseObject({
      at: point,
      out: point,
      level: number,
      street: number,
      to: text,
      half: number.positive(),
      run: number.positive(),
    }),
  ),
  ramps: z.array(z.looseObject({ levels: point, low: point, high: point })),
  look: z.looseObject({ floor: text, floorTile: number, ceiling: text, bulkhead: text }),
  stories: z.array(
    z.looseObject({
      level: number,
      floor: number,
      ceiling: number,
      plates,
      over: plates,
      holes: plates,
      walls: segments,
      rails: segments,
      ways: z.array(z.array(number)),
      rooms: z.array(
        z.looseObject({
          name: text,
          kind: text,
          group: text,
          area: number,
          at: point,
          floor: plates,
          solid: segments,
          glass: segments,
          front: segments,
          door: segment.nullable(),
          shut: z.boolean(),
        }),
      ),
    }),
  ),
});
const machine: z.ZodType<Machine> = z.looseObject({
  id: text,
  paints: z.boolean(),
  long: number.positive(),
  wide: number.positive(),
  tall: number.positive(),
  front: number,
  rear: number,
  lamps: z.array(z.tuple([number, number, number])).optional(),
});
const kind: z.ZodType<Kind> = z.looseObject({
  id: text,
  bones: z.int().positive(),
  frames: z.int().positive(),
  acts: z.record(text, segment),
  tall: number.positive(),
});
const mark: z.ZodType<Mark & Landmark> = z.looseObject({
  name: text,
  file: text,
  x: number,
  y: number,
  z: number,
  turn: number,
  own: z.array(z.int()),
  r: number,
  mx: number,
  my: number,
});
const weather: z.ZodType<Live | null> = z
  .looseObject({
    snowing: number,
    rain: number,
    mist: number,
    cloud: number,
    depth: number,
    says: text.nullable(),
    degrees: number.nullable(),
    wind: number,
    from: number,
  })
  .nullable();

const RUN = 3,
  TRIP = 4,
  pairs = z.array(z.int().min(0)).refine((l) => l.length % 2 === 0, "not pairs of first and last");
const buses: z.ZodType<Raw> = z
  .looseObject({
    day: z.iso.date(),
    like: z.iso.date(),
    note: text,
    routes: z.array(text),
    signs: z.array(text),
    stops: z.array(z.tuple([number, number, text, text])),
    paths: z.array(z.object({ at: line(0), up: pairs, under: pairs })),
    runs: z.array(z.array(z.int()).min(RUN + 4)),
    trips: z.array(z.array(z.int())),
  })
  .superRefine((d, say) => {
    const bad = (message: string) => {
      say.addIssue({ code: "custom", message });
    };
    if (
      d.runs.some(
        ([path, route, sign, ...calls]) =>
          !(path in d.paths) ||
          !(route in d.routes) ||
          !(sign in d.signs) ||
          calls.length % 2 ||
          calls.some((stop, k) => k % 2 === 0 && !(stop in d.stops)),
      )
    )
      bad("a run names a path, route, sign or stop that does not exist");
    if (d.trips.some((t) => !(t[0] in d.runs) || t.length !== TRIP + (d.runs[t[0]].length - RUN) / 2 - 1))
      bad("a trip has not one time for each stop of its run");
  });
const live: z.ZodType<Answer> = z.looseObject({ now: number, cars: z.array(segment) });
const section: z.ZodType<Section> = z.looseObject({
  id: text,
  front: number,
  rear: number,
  axles: z.array(number).min(1),
  doors: z.array(number),
  room: point,
});
const seats: z.ZodType<Seats> = z.looseObject({
  rows: z.record(text, z.looseObject({ ride: point, stop: point })),
  stop: number,
  people: z.record(
    text,
    z.looseObject({
      table: z.int().min(0),
      raise: z.record(text, number),
      heads: z.record(text, z.array(segment)),
      skull: z.object({ at: z.tuple([number, number, number]), size: z.tuple([number, number, number]) }),
    }),
  ),
});
const beyond: z.ZodType<Index> = z.looseObject({
  ground: z.array(z.tuple([number, z.int().positive()])).min(1),
  photo: z.array(z.tuple([number, text])),
  canopy: z.tuple([number, text]),
});
const rows = z.int().min(0),
  farPiece: z.ZodType<Entry> = z
    .tuple([z.int(), z.int(), rows, rows, rows, rows, rows, rows, rows, rows, rows, z.int().min(2).optional()])
    .refine(([, , lines, streets]) => streets <= lines, "a piece counts more streets than lines"),
  farPieces: z.ZodType<Pieces> = z
    .object({ wide: z.array(farPiece).min(1), near: z.array(farPiece).min(1), rows })
    .refine(
      ({ wide, near, rows: all }) => [...wide, ...near].every((e) => e[9] + Math.ceil(e[6] / 512) <= all),
      "houses lie outside their table",
    );
const city = z.union([z.literal(0), z.literal(1), z.literal(2)]),
  maybe = number.optional(),
  thing = z.tuple([z.int().min(0), number, number, number, z.int().min(0), number.nullish(), maybe], text);
const furniture: z.ZodType<Stock> = z
  .looseObject({
    pack: z.string().regex(/^furniture-[0-9a-f]{8}\.glb$/),
    signals: z.object({
      poles: z.array(z.tuple([number, number, z.int().min(0).max(2), maybe])),
      beams: z.array(z.tuple([z.int().min(0), number, number])),
      heads: z.array(z.tuple([z.int().min(0), number, number, number, number, z.int().min(0), flag, flag])),
      names: z
        .array(z.tuple([z.int().min(0), number, number, number, number, z.number().min(0.6).max(3), z.string().min(1)]))
        .optional(),
      dark: z.array(z.int().min(0)).optional(),
    }),
    kinds: z
      .array(
        z.looseObject({
          name: text,
          city,
          see: number,
          near: number,
          looks: z
            .array(
              z.looseObject({
                share: maybe,
                parts: z.array(z.tuple([text, maybe, maybe, maybe, maybe, maybe])).min(1),
              }),
            )
            .min(1),
          solid: z.array(z.tuple([number, number, number])),
          months: z.tuple([z.int().min(1).max(12), z.int().min(1).max(12)]).optional(),
          size: point.optional(),
          wear: point.optional(),
          rest: maybe,
          tints: z.array(z.union([text, z.array(text)])).optional(),
          glow: z.tuple([number, number, number, text]).optional(),
        }),
      )
      .optional(),
    rows: z.record(z.string().regex(/^-?\d+,-?\d+$/), z.array(thing)).optional(),
    covers: z
      .record(
        z.string().regex(/^-?\d+,-?\d+$/),
        z.array(z.tuple([number, number, number, z.int().min(0).max(7), z.int().min(0)])),
      )
      .optional(),
  })
  .superRefine((f, say) => {
    const lost = [...f.signals.beams, ...f.signals.heads, ...(f.signals.names ?? [])].filter(
        ([pole]) => pole >= f.signals.poles.length,
      ).length,
      unknown = Object.values(f.rows ?? {})
        .flat()
        .filter(([k]) => k >= (f.kinds ?? []).length).length;
    const away = Object.entries(f.rows ?? {}).flatMap(([key, list]) =>
      list.filter(([, x, y]) => `${Math.floor(x / 128)},${Math.floor(y / 128)}` !== key),
    ).length;
    if (lost) say.addIssue({ code: "custom", message: `${lost} lamps hang on a pole that does not exist` });
    if (unknown) say.addIssue({ code: "custom", message: `${unknown} things are of a kind that does not exist` });
    if (away) say.addIssue({ code: "custom", message: `${away} things are listed in the wrong block` });
  });
const fences: z.ZodType<Fences> = z
  .looseObject({
    names: z.array(text).min(1),
    rows: z.record(
      z.string().regex(/^-?\d+,-?\d+$/),
      z.array(
        z
          .tuple([z.int().min(0), z.int().min(20).max(450), z.int().min(0)], z.int())
          .refine(
            (l) => l.length >= 7 && l.length % 2 === 1,
            "not a shape, a height, a seed and then two or more points",
          ),
      ),
    ),
  })
  .superRefine((f, say) => {
    const all = Object.values(f.rows).flat(),
      unknown = all.filter(([k]) => k >= f.names.length).length,
      away = all.filter((l) => {
        let x = 0,
          y = 0;
        for (let k = 3; k < l.length; k += 2) {
          x += l[k];
          y += l[k + 1];
          if (Math.min(x, y) < 0 || Math.max(x, y) > 12800) return true;
        }
        return false;
      }).length;
    if (unknown) say.addIssue({ code: "custom", message: `${unknown} fences are of a kind that does not exist` });
    if (away) say.addIssue({ code: "custom", message: `${away} fences leave their block` });
  });
const flight = z.tuple([
    z.int(),
    z.int().min(0).max(2),
    number,
    number,
    number.nullable(),
    number,
    number,
    number,
    number.min(-0.2).max(0.2),
    number.min(0).max(90),
  ]),
  flights: z.ZodType<Heard> = z.object({
    now: number,
    at: number,
    live: z.boolean(),
    next: number.min(15),
    planes: z.array(flight),
  });
const spot4 = z.tuple([number, number, number, number]),
  ring = z.array(z.tuple([number, number])).min(2),
  sands: z.ZodType<Sands> = z.object({
    beaches: z
      .array(
        z.object({
          name: z.string(),
          x: number,
          y: number,
          sand: ring.min(3),
          shore: z.array(ring).min(1),
          chairs: z.array(spot4).min(1),
        }),
      )
      .min(4),
    nets: z.array(spot4),
  });
const yards: z.ZodType<Names> = z
  .object({
    names: z.array(z.string()).min(10),
    trees: number,
    pieces: z.array(z.tuple([number, number, number])).min(100),
  })
  .refine((y) => y.trees < y.names.length, "more kinds of trees than names");
const sheet = z
    .object({
      v: z.array(number).refine((l) => l.length % 3 === 0, "not x, y and z"),
      t: z.array(z.int().min(0)).refine((l) => l.length % 3 === 0, "not triangles"),
    })
    .refine(({ v, t }) => t.every((k) => k < v.length / 3), "a triangle without a corner"),
  many = z.array(z.array(number));
const dug: z.ZodType<Dug> = z.object({
  passages: z
    .array(
      z.object({
        ids: z.array(z.int()).min(1),
        floor: sheet,
        roof: sheet,
        walls: z.array(z.tuple([z.int(), z.array(number)])),
        gates: many,
        ways: many,
      }),
    )
    .min(1),
  ground: z.record(
    z.string().regex(/^-?\d+,-?\d+$/),
    z.object({ gone: z.array(z.int().min(0)), left: z.array(number) }),
  ),
});
const through: z.ZodType<Through[]> = z
  .array(
    z
      .object({
        ways: z.array(z.int()).min(1),
        house: z.int(),
        kind: z.enum(["house", "link", "canopy"]),
        whole: z.boolean(),
        z: number,
        floor: number,
        room: many,
        open: many,
        roof: sheet,
        walls: many,
        posts: z.array(segment),
        lamps: z.array(point),
      })
      .refine((p) => p.z > p.floor, "the ceiling is below the floor"),
  )
  .min(1);
const stair: z.ZodType<Stair> = z.looseObject({
  id: z.int(),
  wide: number.positive(),
  sort: z.int().min(0),
  n: z.int().min(1),
  at: z
    .array(number)
    .min(8)
    .refine((l) => l.length % 4 === 0, "not x, y, ground and top"),
  bank: z.array(number).optional(),
});
const route = z
    .array(number)
    .min(4)
    .refine((l) => l.length % 2 === 0, "not pairs of x and y"),
  stand = z.tuple([number, number, number]),
  airport: z.ZodType<Airport> = z
    .object({
      runways: z.array(z.tuple([number, number, number, number, number])).length(4),
      seats: z.array(stand).min(6),
      parked: z.array(stand),
      ways: z.array(z.array(z.tuple([route, route]))),
    })
    .refine(
      (a) => a.ways.length === a.runways.length && a.ways.every((w) => w.length === a.seats.length),
      "a runway or a stand has no way to it",
    );
const answers: [path: RegExp, shape: z.ZodType][] = [
  [/^\/tile\/-?\d+\/-?\d+$/, tile],
  [/^\/drives$/, drives],
  [/^\/walks$/, z.array(line(HEAD.walk)).min(1)],
  [/^\/names$/, z.array(z.tuple([text, line(0)])) satisfies z.ZodType<Named[]>],
  [/^\/bridges$/, z.looseObject({ decks: z.array(deck) })],
  [/^\/weather$/, weather],
  [/^\/buses$/, buses],
  [/^\/live$/, live],
  [/^\/planes$/, flights],
  [/^\/models\/far\/airport-\d+\.json$/, airport],
  [/^\/models\/far\/yards-\d+\.json$/, yards],
  [/^\/models\/far\/beaches-\d+\.json$/, sands],
  [/^\/indoor$/, indoor],
  [/^\/under$/, dug],
  [/^\/through$/, through],
  [/^\/stairs$/, z.array(stair).min(1)],
  [
    /^\/faces$/,
    z.array(
      z.looseObject({
        ax: number,
        ay: number,
        bx: number,
        by: number,
        z0: number,
        z1: number,
        file: text,
        credit: text,
        own: z.string().regex(/^-?\d+$/),
      }),
    ) satisfies z.ZodType<Face[]>,
  ],
  [/^\/kinds$/, z.record(z.string().regex(/^-?\d+$/), z.int().min(0).max(9))],
  [/^\/frame$/, z.object({ lng: number, lat: number, toLngLat: segment, toLocal: segment }) satisfies z.ZodType<Frame>],
  [/^\/models\/index\.json$/, z.array(mark).min(1)],
  [
    /^\/models\/rides\/(index|school-1|police-1|rescue-1|decorated-1|machines-4|small-4)\.json$/,
    z.array(machine).min(1),
  ],
  [/^\/models\/rides\/transit\.json$/, z.array(section).min(1)],
  [/^\/models\/far\/index(-\d+)?\.json$/, beyond],
  [/^\/models\/far\/pieces(-\d+)?\.json$/, farPieces],
  [/^\/models\/folk\/seats\.json$/, seats],
  [/^\/models\/folk\/(index|riders)\.json$/, z.array(kind).min(1)],
  [
    /^\/models\/shop\/index\.json$/,
    z.array(
      z.looseObject({
        id: text,
        file: text,
        size: z.tuple([number, number, number]),
        against: z.enum(["wall", "middle", "front"]),
        for: z.array(text),
      }),
    ) satisfies z.ZodType<Piece[]>,
  ],
  [
    /^\/models\/finds-names-\d+\.json$/,
    z.array(
      z.union([
        z.tuple([text, z.string(), z.enum(KINDS), number, number, number]),
        z.tuple([
          text,
          z.string(),
          z.literal("street"),
          number,
          number,
          number,
          z.array(
            z
              .array(number)
              .min(4)
              .refine((l) => l.length % 2 === 0, "half a point"),
          ),
        ]),
      ]),
    ),
  ],
  [/^\/models\/kit\/furniture(-\d+)?\.json$/, furniture],
  [/^\/models\/kit\/fences-\d+\.json$/, fences],
  [/^\/models\/day-uses-\d+\.json$/, grid],
  [
    /^\/models\/finds-homes-\d+\.json$/,
    z.array(z.tuple([text, z.array(z.union([text, number])).refine((l) => l.length % 3 === 0, "not number, x and y")])),
  ],
];
export const faults = (path: string, answer: unknown): string[] | null => {
  const shape = answers.find(([p]) => p.test(path))?.[1];
  if (!shape) return null;
  const { error } = shape.safeParse(answer);
  return error ? error.issues.slice(0, 5).map((i) => `${i.path.join(".")} ${i.message}`.trim()) : [];
};
