import * as THREE from "three";
import type { Shape } from "../../place/nature/beach/net-and-towels.ts";
import type { Sport as CourtSport } from "../../place/sport/courts/court-lines.ts";
import courts from "../../place/sport/courts/courts.json" with { type: "json" };
import type { Sport as PitchSport, Place } from "../../place/sport/pitches/pitch-lines.ts";
import pitches from "../../place/sport/pitches/pitches.json" with { type: "json" };
import pools from "../../place/sport/rinks/pool-layouts.json" with { type: "json" };
import type { Rink } from "../../place/sport/rinks/rink-meshes.ts";
import rinks from "../../place/sport/rinks/rinks.json" with { type: "json" };
import type { Exhibit } from "./layout.ts";
import { sized } from "./sized.ts";
import { centred, type Source } from "./source.ts";

const flat = (): number => 0;
const PITCHES: Record<PitchSport, [long: number, wide: number]> = {
  basketball: [30, 17],
  soccer: [107, 70],
  football: [103, 62],
  baseball: [60, 60],
  softball: [42, 42],
  volleyball: [18, 10],
  skate: [20, 12],
};
const BEACH: Record<Shape, string> = {
  parasol: "beach parasol",
  towel: "beach towel",
  chair: "beach chair",
  guard: "lifeguard chair",
  poles: "beach volleyball net",
  lines: "beach volleyball lines",
  ball: "beach volleyball",
};
const rectangle = (long: number, wide: number): [number, number][] => [
  [-long / 2, -wide / 2],
  [long / 2, -wide / 2],
  [long / 2, wide / 2],
  [-long / 2, wide / 2],
];
const yardOf = (sport: CourtSport) => {
  const [l, w] = courts.sports[sport].size,
    long = l + 7,
    wide = w + 4;
  return {
    name: sport,
    turn: 0,
    ring: rectangle(long, wide),
    apron: [96, 122, 98],
    tone: [72, 108, 140],
    light: true,
    fenced: false,
    private: false,
    gates: [[0, -wide / 2, 0] as [number, number, number]],
    courts: [{ sport, at: [0, 0] as [number, number], turn: 0 }],
  };
};
const court = async (sport: CourtSport): Promise<THREE.Object3D> => {
  const [{ build }] = await Promise.all([import("../../place/sport/courts/court-meshes.ts")]),
    yard = yardOf(sport),
    made = build(yard, flat);
  if (!made) throw new Error(`no ${sport} court`);
  made.group.dispatchEvent({ type: "removed" } as never);
  return centred(made.group, true);
};
const netOf = async (sport: CourtSport): Promise<THREE.Object3D> => {
  const [{ net }, netting, { heap }, { built }] = await Promise.all([
      import("../../place/sport/courts/court-meshes.ts"),
      import("../../place/sport/courts/netting.ts"),
      import("../../place/nature/water/extruded-banks.ts"),
      import("../../place/nature/water/shore-meshes.ts"),
    ]),
    h = heap(),
    n = netting.netting();
  net(h, n, { sport, at: [0, 0], turn: Math.PI / 2 }, flat);
  const group = new THREE.Group(),
    cloth = netting.hung(n);
  group.add(built(h));
  if (cloth) group.add(cloth);
  return centred(group, true);
};
const gate = async (): Promise<THREE.Object3D> => {
  const { leaf, look } = await import("../../place/sport/courts/court-gates.ts");
  return centred(new THREE.Mesh(leaf(false), look));
};
const pitch = async (sport: PitchSport): Promise<THREE.Object3D> => {
  const { build } = await import("../../place/sport/pitches/pitch-meshes.ts"),
    place: Place = {
      sport,
      at: [0, 0],
      turn: 0,
      size: PITCHES[sport],
      ...(sport === "soccer" && { posts: "soccer" as const }),
      ...(sport === "football" && { posts: "football" as const }),
    },
    made = build(place, flat);
  if (!made) throw new Error(`no ${sport} pitch`);
  return centred(made.group, true);
};
const rink = async (kind: Rink["kind"]): Promise<THREE.Object3D> => {
  const [{ build }, { loopOf }] = await Promise.all([
      import("../../place/sport/rinks/rink-meshes.ts"),
      import("../../place/sport/rinks/loop-paths.ts"),
    ]),
    ring = rectangle(30, 15),
    made = build(
      { name: "Rink", kind, change: "hut", light: true, world: "both", spread: 1, ring },
      loopOf(ring),
      flat,
    );
  if (!made) throw new Error(`no ${kind} rink`);
  return centred(made.group, true);
};
const pool = async (name: string): Promise<THREE.Object3D> => {
  const [{ pools: all }, { raised }] = await Promise.all([
      import("../../place/sport/rinks/pool-layouts.ts"),
      import("../../place/sport/rinks/splash-pad.ts"),
    ]),
    found = all.find((one) => one.name === name);
  if (!found) throw new Error(`no pool ${name}`);
  return centred(raised(found, 0, flat).group, true);
};
const icecross = async (): Promise<THREE.Object3D> => {
  const [{ pieces }, { track }] = await Promise.all([
      import("../../place/sport/ice-cross/track-structure.ts"),
      import("../../place/sport/ice-cross/course-geometry.ts"),
    ]),
    group = new THREE.Group();
  for (const piece of pieces(track)) group.add(piece);
  return centred(group);
};
const trail = async (): Promise<THREE.Object3D> => {
  const [{ ribbon, pisteSkin }, { covered }] = await Promise.all([
      import("../../place/sport/ski-slopes/index.ts"),
      import("../../place/sport/ski-slopes/piste-data.ts"),
    ]),
    at: [number, number][] = [
      [-10, 0],
      [10, 0],
    ],
    { geometry } = ribbon(
      [{ at, box: [-10, 0, 10, 0], classic: true, skating: true } as never],
      0,
      0,
      flat,
      covered(2),
    );
  return centred(new THREE.Mesh(geometry, pisteSkin()), true);
};
const beach = async (shape: Shape): Promise<THREE.Object3D> => {
  const things = await import("../../place/nature/beach/net-and-towels.ts"),
    cloth = things.canvas(),
    group = new THREE.Group();
  for (const geometry of things.shapes()[shape]) group.add(new THREE.Mesh(geometry, cloth));
  if (shape === "poles") {
    const { NET } = things;
    group.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(NET.long, NET.deep).translate(0, NET.top - NET.deep / 2, 0),
        things.mesh(),
      ),
    );
  }
  return centred(group, true);
};

interface Entry {
  key: string;
  name: string;
  make: () => Promise<THREE.Object3D>;
}
const entry = (key: string, name: string, make: () => Promise<THREE.Object3D>): Entry => ({ key, name, make });
const ENTRIES: Entry[] = [
  ...(Object.keys(courts.sports) as CourtSport[]).flatMap((sport) => [
    entry(`court-${sport}`, `${sport} court`, () => court(sport)),
    entry(`net-${sport}`, `${sport} net`, () => netOf(sport)),
  ]),
  entry("gate", "court gate", gate),
  ...(Object.keys(pitches.bounds) as PitchSport[]).map((sport) =>
    entry(`pitch-${sport}`, `${sport} ground`, () => pitch(sport)),
  ),
  ...(Object.keys(rinks.kinds) as Rink["kind"][]).map((kind) =>
    entry(`rink-${kind}`, `outdoor ${kind === "board" ? "boarded" : kind} rink`, () => rink(kind)),
  ),
  ...pools.map(({ name }, k) => entry(`pool-${k + 1}`, `${name} pool`, () => pool(name))),
  entry("icecross", "ice cross course", icecross),
  entry("piste", "groomed ski trail", trail),
  ...Object.entries(BEACH).map(([shape, label]) => entry(`beach-${shape}`, label, () => beach(shape as Shape))),
];

export const sportSource: Source = {
  name: "sport",
  list: async () =>
    ENTRIES.map(
      ({ key, name }): Exhibit =>
        sized({
          id: `sport:${key}`,
          name,
          kind: key,
          group: "Sports grounds",
          source: "sport",
        }),
    ),
  make: async (id) => {
    const found = ENTRIES.find((one) => `sport:${one.key}` === id);
    if (!found) throw new Error(`no sport exhibit ${id}`);
    return found.make();
  },
};
