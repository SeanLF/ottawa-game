import { z } from "zod";
import { among, pick } from "../cities/city.ts";
import { STYLES } from "../core/state.ts";
import coats from "./coats.json" with { type: "json" };
import { SORTS, stocked } from "./stalls.ts";
import type { Door, Plan, Plate, Point, Ramp, Room, Segment, Slab, Story } from "./plan.ts";

const metre = z.number(),
  pair = z.tuple([metre, metre]),
  box = z.tuple([metre, metre, metre, metre]),
  tone = z.string().regex(/^#[\da-f]{6}$/),
  side = z.enum(["front", "back", "left", "right"]),
  act = z.enum(["stand", "talk", "hear", "phone", "sit"]);
/** In which of the four cities something is there; everywhere when it does not say. */
const only = z.array(z.enum(STYLES)).optional();
/** During which of its uses something is there; always when it does not say. */
const during = z.string().optional();
const bay = z.strictObject({ at: metre, radius: metre });
const ceiling = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("flat") }),
  /** Beams that cross, with a sunk field between them. */
  z.strictObject({
    kind: z.literal("beams"),
    across: z.int(),
    along: z.int(),
    deep: metre,
    /** Whether they are covered with gold leaf. */ gilt: z.boolean().default(false),
    /** How many fields in its middle, across and along, are glass under the sky. */ sky: pair.optional(),
  }),
  /** A round vault along x with coffers, and a smaller one across it at every bay. */
  z.strictObject({ kind: z.literal("barrel"), radius: metre, spring: metre, bays: z.array(bay) }),
  /** A flat border round one sunk field, with a rim of metal. */
  z.strictObject({ kind: z.literal("tray"), border: metre, deep: metre }),
  /** Arches on both sides under a pointed vault with ribs: `half` from its middle to the arches, `low` over the aisles behind them, `side` the height of the vaults across it. */
  z.strictObject({ kind: z.literal("nave"), half: metre, low: metre, spring: metre, side: metre, bays: z.int() }),
  /** A fan vault on one column in the middle and on a ring of piers, `inner` metres away from it, with a passage behind them. */
  z.strictObject({ kind: z.literal("fan"), inner: metre, low: metre, spring: metre, core: metre, reach: metre }),
  /** A dome over floors of books: `front` is where the bookcases end that stand out into the room, `ring` and `rim` how wide and how high its lantern begins. */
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
  /** A striped cloth that climbs from `low` at the walls to a ridge. */
  z.strictObject({ kind: z.literal("tent"), low: metre }),
  /** A roof of glass on ribs, `bay` metres apart, that climbs from `low` at the walls to a ridge. */
  z.strictObject({ kind: z.literal("glass"), low: metre, bay: metre }),
  /** A roof of boards on `bays` trusses of timber, from `low` at the long sides to a ridge along y. */
  z.strictObject({ kind: z.literal("trusses"), low: metre, bays: z.int() }),
  /** A flat roof with squares of sky, on trusses of steel that cross: `low` is their underside; see girders.ts. */
  z.strictObject({
    kind: z.literal("girders"),
    low: metre,
    step: metre,
    across: z.array(metre),
    along: z.array(metre),
    light: metre,
    lights: z.array(pair),
  }),
  /** A curved roof along x on arches of steel; see arches.ts. */
  z.strictObject({
    kind: z.literal("arches"),
    line: z.array(pair).min(2),
    crest: z.array(pair).min(2),
    chord: z.array(pair).min(2),
    at: z.array(metre),
    pane: metre,
  }),
  /** Nothing: one looks up into the yard round it. */
  z.strictObject({ kind: z.literal("open") }),
  /** A shallow vault along x between two low walls. */
  z.strictObject({ kind: z.literal("arc"), spring: metre, ribs: z.int() }),
]);
const room = z.strictObject({
  id: z.string(),
  name: z.string(),
  level: z.int(),
  box,
  /** How many sides it has: a round one has many, all equally far from its middle. */ sides: z.int().default(4),
  high: metre,
  walls: z.enum(["stone", "wood", "plaster", "cloth"]),
  /** How high the wood goes on a plastered wall, or on one that is all wood. */ panel: metre.default(0),
  floor: z.enum(["marble", "carpet", "wood"]),
  ceiling,
  /** Heights of the mouldings on its walls. */ courses: z.array(metre).default([]),
  /** The stone foot of its walls. */ foot: metre.default(0.3),
  /** The colour of its carpet and its seats, when it has its own. */ dress: z.enum(["moss", "ruby"]).optional(),
  /** Where he stands and looks when he comes from the map or the search. A room without it has no name there. */ stand:
    z
      .strictObject({
        at: pair,
        /** In degrees. */ turn: metre,
        /** Up or down in radians, never far from level: more and he sees nothing but the ceiling. */ tilt: z
          .number()
          .min(-0.4)
          .max(0.4)
          .default(0),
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
  /** To which side it goes up. */ up: side,
  steps: z.int(),
  high: metre,
  /** It stands free in a tall room, without walls or a roof, between rails of this kind. */ rail: RAILS.optional(),
});
/** A floor that hangs in a tall room: a gallery round an opening, a landing, a bridge. Its boxes lie side by side, with a rail wherever they end in the air. */
const deck = z.strictObject({
  name: z.string(),
  /** The tall room round it. */ room: z.string(),
  level: z.int(),
  boxes: z.array(box).min(1),
  rail: RAILS,
  thick: metre.default(0.34),
  /** Small vaults under it, so wide, that rise so far from the wall to its edge. */ vaults: z
    .strictObject({ bay: metre, rise: metre })
    .optional(),
});
/** An opening between two rooms that one looks through and does not walk through, heights over the street: a wide window with an arched head and bars of stone. */
const light = z.strictObject({
  box,
  from: metre,
  to: metre,
  /** How many tall panes stand side by side in it. */ panes: z.int(),
});
const window = z.strictObject({
  room: z.string(),
  side,
  at: metre,
  sill: metre,
  half: metre,
  straight: metre,
  round: z.boolean().default(true),
  /** The city itself stands behind it, so it has no bars and no painted daylight. */ clear: z.boolean().default(false),
  /** Two tall sheets of glass in a slim frame, as in a house of our time. When it is clear too, the city is behind it. */ large:
    z.boolean().default(false),
  /** Panes of many colours. */ stained: z.boolean().default(false),
  /** How many sheets a large one has across and up. */ sheets: pair.optional(),
});
const column = z.strictObject({
  level: z.int(),
  at: z.array(pair),
  base: metre,
  high: metre,
  thick: metre,
  /** The block of the beam that lies on it: as wide as this, back to the wall, so high. */ block: z.strictObject({
    wide: metre,
    deep: metre,
    high: metre,
  }),
});
/** An old courtyard under a roof of glass, over and round the rooms that stand in it. Heights over the street. */
const yard = z.strictObject({
  box,
  /** The open room in its middle. */ over: box,
  /** From where its walls are seen. */ foot: metre,
  eaves: metre,
  ridge: metre,
  /** How far the old roofs lean back from it. */ back: metre,
  rim: metre,
  crown: metre,
  windows: z.array(z.strictObject({ side, at: metre, sill: metre, half: metre, straight: metre })),
  dormers: z.array(z.strictObject({ side, at: metre })),
  gables: z.array(z.strictObject({ side, at: metre })),
  /** Trees of steel that carry the glass, where they fork and how far their arms reach. */ trees: z.array(pair),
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
  /** Over the floor. */ up: metre.default(0),
  size: z.array(metre).default([]),
  /** Which picture of `art.json` hangs in it. */ picture: z.string().optional(),
  in: only,
  use: during,
});
const words = { en: z.string().min(1), fr: z.string().min(1) };
/** What its display shows on a floor, in metres over the street, and what is said to him there. */
const stop = z.strictObject({ level: z.int(), at: pair, shows: z.int(), says: z.string() });
/** An elevator between two floors. Its cars are square rooms of the hall, alike, `half` as wide as this round `at`, with the door on their right side. */
const lift = z.strictObject({
  half: metre,
  door: z.strictObject({ half: metre, high: metre, deep: metre }),
  sign: z.strictObject({ en: z.string(), fr: z.string() }),
  stops: z.tuple([stop, stop]),
  /** Half the width of the shaft round its car, on a floor where one walks round it. */ shaft: metre,
});
const look = z.strictObject({
  stone: tone,
  vault: tone,
  trim: tone,
  wood: tone,
  floor: tone,
  metal: tone,
  cloth: tone,
  /** When it has another colour than the cloth. */ carpet: tone.optional(),
  /** The green of the Commons and the red of the Senate, for rooms that wear them. */ moss: tone.default("#4c7a45"),
  ruby: tone.default("#a3202c"),
  lamp: tone,
  warm: metre,
});
const LEAVES = z.enum(["glass", "bronze", "wood", "revolving"]);
/** Who works before the house, in which coat; see coats.json. */
const staff = z.strictObject({
  at: pair,
  turn: metre,
  up: metre,
  coat: z.enum(Object.keys(coats) as [keyof typeof coats, ...(keyof typeof coats)[]]).optional(),
});
/** What stands before a hotel for whoever arrives: a carpet from the kerb to the door, a stand with keys, and a car that waits. */
const forecourt = z.strictObject({
  /** The paved floor under the porch, as high as the floor of the house, which the ground does not know. */ floor: box,
  /** From its edge a slope of stone goes down to the ground: how far it falls at the two ends of its lower edge. */ slopes:
    z.array(z.strictObject({ box, down: z.enum(["front", "right"]), falls: pair })),
  tone,
  /** Half its width, where it begins at the door and ends at the kerb. */ carpet: z.strictObject({
    half: metre,
    from: metre,
    to: metre,
  }),
  stand: z.strictObject({ at: pair, turn: metre }),
  /** What waits under the porch. */ cars: z.array(
    z.strictObject({ at: pair, turn: metre, model: z.string(), paint: tone, in: only }),
  ) /** Where the valet puts his car, and where he brings it back to, in the city: x, y and the way it looks. */,
  /** Where he stops with a car that the valet may take: under the porch and in the lane before it, never on the street. */ arrives:
    z.array(box),
  lot: z.tuple([metre, metre, metre]),
  back: z.tuple([metre, metre, metre]),
});
const dated = z.tuple([z.int().min(1).max(12), z.int().min(1).max(31)]);
/** When it is open to visitors, and what is said to him at its door when it is not. `away`: in cities where nobody is let in. */
const visits = z.strictObject({
  seasons: z.array(z.strictObject({ from: dated, to: dated, hours: pair, says: z.string() })),
  away: z.partialRecord(z.enum(STYLES), z.string()).default({}),
});
/** One house with a hall that he can visit. Metres in its own frame: x to his right as he comes in, y into the house from the front of the door, heights over the street. */
/** The way before a door on which the walls of the city do not hold him: metres from the door, half its width, and the ground at its edge. */
const porch = z
  .strictObject({
    deep: metre,
    half: metre,
    foot: metre,
    /** Where the way out bends: metres out from the door, and the height there over the street. */ bends: z
      .array(pair)
      .optional(),
  })
  .optional();
export const blueprint = z
  .strictObject({
    id: z.string(),
    name: z.string(),
    at: pair,
    /** Degrees counter-clockwise from east: where he looks as he walks in. */ facing: metre,
    street: metre,
    door: z.strictObject({
      to: z.string(),
      level: z.int(),
      open: metre,
      high: metre,
      thick: metre,
      /** One that turns stands right in the wall to the street; its thing is made from this. */ leaves:
        LEAVES.default("glass"),
      porch,
      /** A stone frame that stands before the wall, where the outside of the house has no doorway of its own. */ case: z
        .strictObject({
          wide: metre,
          high: metre,
          deep: metre,
          tone,
          /** The name of the house, over the door. */ name: z.strictObject(words).optional(),
        })
        .optional(),
    }),
    /** Its other doors to a street, at the same level. `turn`: where he looks as he walks in, degrees from x; `foot`: the ground before it, over that of the first door. */
    gates: z
      .array(
        z.strictObject({
          to: z.string(),
          at: pair,
          turn: z.literal([0, 90, 180, 270]),
          open: metre,
          high: metre,
          foot: metre.default(0),
          /** Like those of the first door when it does not say. */ leaves: LEAVES.optional(),
          porch,
        }),
      )
      .default([]),
    /** The steps and terraces before the door, heights over the street. `up` of a floor: at its near left corner, its near right one and its far left one; it is flat between them. */
    approach: z
      .strictObject({
        floors: z.array(z.strictObject({ box, up: z.tuple([metre, metre, metre]) })),
        walls: z.array(z.strictObject({ line: box, from: metre, high: metre })),
        /** They lie within the outline that the house has on the map, so that only the way to its door may lead over them. */ within:
          z.boolean().default(false),
        /** Steps that the outside of the house does not have. */ steps: z
          .array(z.strictObject({ box, from: metre, high: metre }))
          .default([]),
        tone: tone.optional(),
      })
      .optional(),
    /** The door lies under its house, in a room that is open to the street between pillars. `rim`: its outline, from the left end of the wall with the door round to the right one; `lid`: its ceiling over the street; `house`: its number on the map. */
    under: z.strictObject({ house: z.int(), lid: metre, rim: z.array(pair), piers: z.array(box) }).optional(),
    /** On the map the house is as wide as the roof that goes all round it. `eaves`: the edge of that roof; `body`: its real walls; `recess`: how much wider than a door the recess is in which it lies, at the ends and at the sides; `lid`: the underside of the roof over the street. */
    canopy: z.strictObject({ house: z.int(), lid: metre, eaves: box, body: box, recess: pair }).optional(),
    /** What the house is used for over the year, when that changes: in which months of the year it is which. */ uses: z
      .array(z.strictObject({ id: z.string(), months: z.array(z.int().min(1).max(12)).min(1) }))
      .default([]),
    /** In which cities one can go in. */ cities: z.array(z.enum(STYLES)).default(["today", "solarpunk", "cyberpunk"]),
    visits: visits.optional(),
    levels: z.array(
      z.strictObject({
        level: z.int(),
        z: metre,
        /** High over the city, with clear windows all round: metres round him in which nothing of the city is drawn, because the outside of the house stands there. */ clear:
          metre.optional(),
      }),
    ),
    lift: lift.optional(),
    /** Walls of glass through which one sees the city itself, as far out as the front of the doors beside them. `turn`: the way one looks out; `low` and `high` over the street; `from`: where one stands who can see it. The windows before it are `clear`. */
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
          /** It meets another one at a corner, so that one sees the city through both at once. */ corner: z
            .boolean()
            .default(false),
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
    /** What some of its surfaces are, when they are not smooth blocks, coffers, squares of marble and carpet. */ clad: z
      .strictObject({
        stone: z.enum(["rubble", "ashlar", "bricks"]),
        vault: z.enum(["copper", "books", "stripes", "plaster"]),
        marble: z.enum(["slabs", "bricks"]),
        carpet: z.literal("parquet"),
      })
      .partial()
      .optional(),
    things: z.array(thing),
    /** Who stands there, and the lines along which people walk. */
    people: z.array(
      z.strictObject({
        level: z.int(),
        at: pair,
        turn: metre,
        act,
        up: metre.default(0),
        /** Which of the people it is, when that matters. */ body: z.string().optional(),
        in: only,
        use: during,
      }),
    ),
    /** Who serves in the shops of its outside, that open to the street. They stand in the city, not in the hall, `up` over the street. */ fronts:
      z.array(staff).default([]),
    forecourt: forecourt.optional(),
    walks: z.array(z.strictObject({ level: z.int(), busy: metre, line: z.array(pair) })),
    /** Which share of its seats is taken. */ sitting: metre,
    /** Who may sit, stand and talk there; anybody when it does not say. */ cast: z.array(z.string()).default([]),
    /** What the sides of its doorways and windows are made of. */ lined: z
      .enum(["stone", "trim", "wood"])
      .default("stone"),
    /** Whether leaves lie on its carpet. */ leaves: z.boolean().default(true),
    /** Where somebody stands who has to answer to the judge. */ dock: z
      .strictObject({ level: z.int(), at: pair, turn: metre })
      .optional(),
    /** The colours of each city; one that is not told has those of today. */ looks: z.strictObject({
      today: look,
      solarpunk: look.optional(),
      cyberpunk: look.optional(),
      old: look.optional(),
    }),
    /** Which piece of the shop's models, and how large. */ plants: z.array(
      z.strictObject({
        level: z.int(),
        piece: z.string(),
        at: pair,
        size: metre.default(1),
        r: metre.default(0.5),
        /** The way it looks; when that does not matter, every one looks another way. */ turn: metre.optional(),
        in: only.default(["solarpunk"]),
        use: during,
      }),
    ),
    /** The shops of a market hall: what they sell, their middle, and the way they look. */ stalls: z
      .array(
        z.strictObject({
          goods: z.enum(SORTS),
          level: z.int(),
          at: pair,
          turn: metre,
          /** Shops of the city data in this house that it stands for. */ also: z.array(z.string()).default([]),
          use: during,
          ...words,
        }),
      )
      .default([]),
    /** Signs that hang across a doorway, from jamb to jamb: where the way leads, and on its back where one comes from. `turn`: the way its front looks. */ boards:
      z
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
    /** Names on a wall or on a thing. `turn`: the way they look. */ labels: z
      .array(z.strictObject({ level: z.int(), at: pair, turn: metre, up: metre, wide: metre, use: during, ...words }))
      .default([]),
    /** Boards that say what leaves next, by the clock of the city. `by`: the track or the gate. */ departures: z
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
    /** Signposts on the floor, one line for each place, with an arrow for who stands before it. `turn`: the way it looks. Each stands on a thing of the kind "guidepost". */ guides:
      z
        .array(
          z.strictObject({
            level: z.int(),
            at: pair,
            turn: metre,
            lines: z
              .array(
                z.strictObject({
                  ...words,
                  /** `aside`: ahead and to the left. `veer`: ahead and to the right. */ to: z.enum([
                    "left",
                    "aside",
                    "ahead",
                    "veer",
                    "right",
                  ]),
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
/** What a house is used for in a month, when that changes over the year. */
export const useIn = ({ uses }: Pick<Blueprint, "uses">, month: number): string | undefined =>
  uses.find((u) => u.months.includes(month))?.id;
/** One month of each of its uses. */
export const monthsOf = ({ uses }: Pick<Blueprint, "uses">): number[] =>
  uses.length ? uses.map((u) => u.months[0]) : [6];
/** A hall as it is in one of the four cities, in a month of the year. */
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
  /** Between a door that turns and the wall beside it. */ SLIT = 0.03;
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
/** The walls of a room, the front one first, then round to the right. */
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
/** The part of a line that lies in a box, from 0 to 1 along it. */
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
/** Where a wall is open, in metres along it from its start. */
export const gaps = (wall: Segment, boxes: readonly Box[]): Point[] => {
  const long = Math.hypot(wall[2] - wall[0], wall[3] - wall[1]);
  return boxes
    .flatMap((b) => {
      const s = span(wall, b);
      return s ? [[s[0] ? s[0] * long + TOUCH : 0, s[1] < 1 ? s[1] * long - TOUCH : long] as Point] : [];
    })
    .sort((a, b) => a[0] - b[0]);
};
/** What is left of a wall beside its openings. */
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
/** All its doors to the street, the first one before the others: the front of each, where he looks as he walks in, and the way through the wall. */
export const doorsOf = ({
  door,
  gates,
}: Pick<Blueprint, "door" | "gates">): (Omit<Blueprint["gates"][number], "turn"> & { turn: number; box: Box })[] =>
  [
    {
      to: door.to,
      at: [0, 0] as [number, number],
      turn: 90,
      open: door.open,
      high: door.high,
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
/** The doors of the street that turn: each circle touches the front of the house from within, so it stands in the wall and not in the room behind. */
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
/** Everything he can walk through on a floor besides the rooms: doorways, the front door and the ends of the stairs. */
export const through = (h: Pick<Blueprint, "ways" | "stairs"> & Doors, level: number): Box[] => [
  ...h.ways.filter((w) => w.level === level).map((w) => w.box),
  ...h.stairs.filter((s) => !s.rail && s.levels.includes(level)).map((s) => s.box),
  ...(h.door.level === level ? doorsOf(h).map((d) => d.box) : []),
];
export const heightOf = (h: Pick<Blueprint, "levels">, level: number): number =>
  h.levels.find((l) => l.level === level)?.z ?? 0;

type Decked = Pick<Blueprint, "rooms" | "decks" | "stairs">;
/** The tall rooms that have a floor hanging in them on a level. */
export const tallOn = ({ rooms, decks }: Decked, level: number): Blueprint["rooms"] =>
  rooms.filter((r) => r.level !== level && decks.some((d) => d.level === level && d.room === r.id));
/** Where a hanging floor ends in the air: not at a wall, at the next piece of floor or at a flight of stairs. */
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
      .flatMap((e) => beside(e, gaps(e, [...d.boxes.filter((o) => o !== b), ...beyond]))),
  );
};
/** Whether a flight between rails is a block of stone down to the floor of the room that it starts in. */
export const blockIn = (h: Pick<Blueprint, "rooms">, s: Blueprint["stairs"][number]): boolean =>
  s.rail === "iron" &&
  h.rooms.some(
    ({ level, box: [x0, y0, x1, y1] }) =>
      level === s.levels[0] && s.box[0] >= x0 && s.box[1] >= y0 && s.box[2] <= x1 && s.box[3] <= y1,
  );
/** From the frame of the house to the city and back. */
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
    /** A direction in the house, degrees from its x, as an angle in the city. */ turn: (degrees: number): number =>
      a - Math.PI / 2 + (degrees * Math.PI) / 180,
  };
};
/** The parts of a hall that are never seen together: its floors on the ground, and each floor high over the city. */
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
/** The outside of the shaft where one can walk round it, with the gap of its door, and the two sides of that door. */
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
/** The line of its door on a floor, on the side of the car. */
export const gateOf = ({ half, door, stops }: NonNullable<Blueprint["lift"]>, stop: 0 | 1): Segment => {
  const [x, y] = stops[stop].at;
  return [x + half, y - door.half, x + half, y + door.half];
};
/** The plan that the walk rules, the doors and the map ask, made from the data of a hall. */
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
      open: d.open,
      high: d.high,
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
  const ramps: Ramp[] = h.stairs.map(({ box: [x0, y0, x1, y1], levels, up }, k) => {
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
      ...(h.stairs[k].rail && { free: true }),
      ...(blockIn(h, h.stairs[k]) && { block: true }),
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
/** Whether a box lies in the middle of a room. */
const within = (rooms: readonly { box: Box }[], [x0, y0, x1, y1]: Box): boolean =>
  rooms.some(({ box: [a, b, c, d] }) => x0 > a && y0 > b && x1 < c && y1 < d);
/** Whether one line lies on another. */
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
/** How far a place is from a house, in metres: nothing inside its outline. */
export const apart = (outline: readonly Point[][], x: number, y: number): number => {
  let least = Infinity;
  for (const ring of outline) {
    let odd = false;
    for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
      const [ax, ay] = ring[j],
        [bx, by] = ring[k],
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
