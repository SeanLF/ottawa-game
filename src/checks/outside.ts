import { nearestPoint } from "../base/core/solid-volume.ts";
import { railEdges } from "../base/core/stair-rails.ts";
import type { Firm } from "../place/buildings/houses/mesh-builder.ts";
import type { Solid } from "../place/buildings/interiors/solids.ts";
import { ADISOKE_EDGES, adisoke } from "../place/buildings/landmarks/adisoke.ts";
import {
  CORNERS,
  dufferin,
  LOWER,
  LOWER_EDGES,
  sappers,
  TERRACE,
  TERRACE_EDGES,
  UPPER,
  UPPER_EDGES,
} from "../place/buildings/landmarks/bridges.ts";
import { CLIFF_DECKS, CLIFF_EDGES, cliff } from "../place/buildings/landmarks/cliff-wall.ts";
import { COLLEGE, COLLEGE_EDGES, college } from "../place/buildings/landmarks/college.ts";
import { EDGES, DECKS as KIWEKI, kiweki } from "../place/buildings/landmarks/kiweki.ts";
import type { sheet } from "../place/buildings/landmarks/mesh-sheet.ts";
import { DECKS as PIDABAN, pidaban } from "../place/buildings/landmarks/pidaban.ts";
import { office, PLACE } from "../place/buildings/landmarks/postoffice.ts";
import { abutments } from "../place/ground/bridges/abutment.ts";
import type { Deck } from "../place/ground/bridges/bridge-decks.ts";
import type { Edge } from "../place/ground/bridges/parapet.ts";
import { RAILS, type RailKind, railOn, railsAlong, railsAmong, slopeOf } from "../place/ground/bridges/rails.ts";
import { railings, type Spiral } from "../place/ground/stairs/spiral-geometry.ts";
import { endsOf, railsOf } from "../play/player/rails.ts";
import { type Difference, differences, type Triangle } from "./solids.ts";

const ROW = 8,
  EVERY = 2;
const solidsIn = (kind: string, edges: ArrayLike<number>): Solid[] =>
  Array.from({ length: edges.length / ROW }, (_, k) => {
    const [ax, ay, bx, by, from, high, base] = Array.from({ length: ROW }, (__, n) => edges[k * ROW + n]),
      lifted = from > 0.05 ? from : 0;
    return { kind, line: [ax, ay, bx, by], foot: base + lifted, tall: high - lifted };
  });
const BROAD = new Set(["abutment", "edge", "landmark rail"]);
export const compared = (
  place: string,
  solids: readonly (Solid & { elsewhere?: boolean })[],
  drawn: Triangle[],
): Difference[] =>
  [...Map.groupBy(solids, ({ kind }) => kind)].flatMap(([what, own]) =>
    differences({
      hall: place,
      solids: BROAD.has(what) ? own.map((s) => ({ ...s, kind: "wall" })) : own,
      outlines: [],
      made: [{ what: place, drawn }],
      floors: [],
      stands: () => true,
      reached: new Set(),
    }).map((d) => ({ ...d, what })),
  );
type Run = [Edge, Edge];
type Built = Pick<Deck, "rings" | "roads" | "open" | "truss" | "name">;
const STEEP = 0.05,
  BLOCK = 1.5,
  steepness = ([a, b]: Run): number => Math.abs(b[2] - a[2]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
const nextTo = (run: Run, [[ax, ay], [bx, by]]: readonly (readonly number[])[]): boolean => {
  const [x, y] = [0, 1].map((c) => (run[0][c] + run[1][c]) / 2),
    [p, q] = nearestPoint([ax, ay], [bx, by], x, y);
  return Math.hypot(p - x, q - y) < BLOCK + Math.hypot(run[1][0] - run[0][0], run[1][1] - run[0][1]) / 2;
};
const placed = ({ rings, truss }: Built, kind: string, run: Run): string => {
  if (rings.flatMap(abutments).some(({ piers }) => piers.some((p) => nextTo(run, p)))) return "rail at an abutment";
  const chords = truss.flatMap(([ax, ay, bx, by], k) => {
    const [cx, cy, dx, dy] = truss[k + 1] ?? truss[k];
    return [
      [
        [ax, ay],
        [cx, cy],
      ],
      [
        [bx, by],
        [dx, dy],
      ],
    ];
  });
  if (chords.some((c) => nextTo(run, c))) return "rail at a truss";
  return steepness(run) > STEEP ? "steep rail" : `${kind} rail`;
};
export const bridgeSolids = (d: Built, all: readonly Built[] = [d]): Solid[] => [
  ...railsAmong(d, all).flatMap((run) =>
    solidsIn(placed(d, railOn(d), run), railEdges(slopeOf(run), RAILS[railOn(d)].top)),
  ),
  ...solidsIn("truss", railsOf([{ ...d, rings: [] }])),
  ...solidsIn("abutment", endsOf([d])),
];
export const porchSolids = (firm: readonly Firm[]): (Solid & { elsewhere?: boolean })[] =>
  firm
    .filter(({ kind }) => kind !== "step")
    .map(({ kind, x, y, z, turn, w, d, h }) => {
      const slab = kind === "floor",
        way = w >= d ? turn : turn + Math.PI / 2,
        half = Math.max(w, d) / 2,
        out = slab ? d / 2 : 0,
        [mx, my] = [x + Math.sin(turn) * out, y - Math.cos(turn) * out],
        [c, s] = [Math.cos(way) * half, Math.sin(way) * half];
      return { kind: "porch", line: [mx - c, my - s, mx + c, my + s], foot: z, tall: h, elsewhere: slab };
    });
export const stairSolids = (s: Spiral): Solid[] => solidsIn("rail", railings(s));
interface Level {
  rings: readonly (readonly (readonly number[])[])[];
}
const ringsOf = ({ rings }: Level): Deck["rings"] =>
  rings.map((ring) => ring.map(([x, y, z, over]) => [x, y, z, over]));
interface Edged {
  decks: readonly Level[];
  edges: readonly number[];
  rail?: RailKind;
}
export interface Landmark extends Edged {
  name: string;
  x: number;
  y: number;
  draw: (s: ReturnType<typeof sheet>, x: number, y: number, detail: boolean) => void;
}
export const landmarkSolids = ({ decks, edges, rail }: Edged): Solid[] => [
  ...solidsIn("landmark rail", railsOf(decks.map((d) => ({ rings: ringsOf(d), truss: [], roads: [], rail })))),
  ...solidsIn("edge", edges),
];
export const LANDMARKS: Landmark[] = [
  { name: "Kiweki Point", x: -375.9, y: 993.3, decks: KIWEKI, edges: EDGES, rail: "kiweki", draw: kiweki },
  { name: "Pidaban Footbridge", x: -225, y: 888, decks: PIDABAN, edges: [], rail: "pidaban", draw: pidaban },
  {
    name: "Sappers' Bridge",
    x: 153.7,
    y: 423.5,
    decks: [LOWER],
    edges: LOWER_EDGES,
    rail: "sappers-bridge",
    draw: sappers,
  },
  {
    name: "Dufferin Bridge",
    x: 115,
    y: 443,
    decks: [UPPER, CORNERS],
    edges: UPPER_EDGES,
    rail: "dufferin-bridge",
    draw: dufferin,
  },
  {
    name: "Post Office of 1876",
    x: PLACE[0],
    y: PLACE[1],
    decks: [TERRACE],
    edges: TERRACE_EDGES,
    rail: "post-office",
    draw: office,
  },
  { name: "Cliff Energy Centre", x: -826, y: 100, decks: CLIFF_DECKS, edges: CLIFF_EDGES, draw: cliff },
  { name: "Adisoke", x: -1033, y: -556, decks: [], edges: ADISOKE_EDGES, draw: adisoke },
  { name: "College of Ottawa", x: COLLEGE[0], y: COLLEGE[1], decks: [], edges: COLLEGE_EDGES, draw: college },
];
export interface Footing {
  at: readonly [x: number, y: number, z: number];
  out: readonly [x: number, y: number];
  steep: number;
  half: number;
}
export const alongRails = (d: Built, holds: (x: number, y: number) => boolean): Footing[] =>
  railsAlong(d).flatMap(([a, b]) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      many = Math.max(1, Math.round(long / EVERY)),
      n: [number, number] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
    return Array.from({ length: many }, (_, k): Footing => {
      const u = (k + 0.5) / many,
        [x, y, z] = [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * u),
        side = holds(x + n[0] * 0.3, y + n[1] * 0.3) ? -1 : 1;
      return {
        at: [x, y, z],
        out: [n[0] * side, n[1] * side],
        steep: steepness([a, b]),
        half: long / many / 2,
      };
    });
  });
