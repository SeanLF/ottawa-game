import * as THREE from "three";
import courts from "../courts/courts.json" with { type: "json" };
import pitches from "../pitches/pitches.json" with { type: "json" };
import rinks from "../rinks/rinks.json" with { type: "json" };
import pools from "../rinks/pools.json" with { type: "json" };
import type { Sport as CourtSport } from "../courts/marks.ts";
import type { Sport as PitchSport, Place } from "../pitches/marks.ts";
import type { Shape } from "../beach/things.ts";
import type { Rink } from "../rinks/build.ts";
import type { Exhibit } from "./items-layout.ts";
import { centred, type Source } from "./items-source.ts";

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
const BEACH: Record<Shape, [label: string, radius: number, height: number]> = {
  parasol: ["beach parasol", 1.3, 2.3],
  towel: ["beach towel", 1, 0.1],
  chair: ["beach chair", 0.6, 1.1],
  guard: ["lifeguard chair", 1.2, 2.8],
  poles: ["beach volleyball net", 4.5, 2.6],
  lines: ["beach volleyball lines", 8.5, 0.1],
  ball: ["beach volleyball", 0.2, 0.3],
};
const rectangle = (long: number, wide: number): [number, number][] => [
  [-long / 2, -wide / 2],
  [long / 2, -wide / 2],
  [long / 2, wide / 2],
  [-long / 2, wide / 2],
];
const yardOf = (sport: CourtSport, fenced: boolean) => {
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
    fenced,
    private: false,
    gates: [[0, -wide / 2, 0] as [number, number, number]],
    courts: [{ sport, at: [0, 0] as [number, number], turn: 0 }],
  };
};
const court = async (sport: CourtSport, fenced: boolean): Promise<THREE.Object3D> => {
  const [{ build }, { leaf, look }] = await Promise.all([import("../courts/build.ts"), import("../courts/gate.ts")]),
    yard = yardOf(sport, fenced),
    made = build(yard, flat);
  if (!made) throw new Error(`no ${sport} court`);
  made.group.dispatchEvent({ type: "removed" } as never);
  if (fenced) {
    const gate = new THREE.Mesh(leaf(false), look);
    gate.position.set(-0.6, 0, -yard.gates[0][1]);
    made.group.add(gate);
  }
  return centred(made.group, true);
};
const netOf = async (sport: CourtSport): Promise<THREE.Object3D> => {
  const [{ net }, netting, { heap }, { built }] = await Promise.all([
      import("../courts/build.ts"),
      import("../courts/netting.ts"),
      import("../water/sweep.ts"),
      import("../water/stone.ts"),
    ]),
    h = heap(),
    n = netting.netting();
  net(h, n, { sport, at: [0, 0], turn: 0 }, flat);
  const group = new THREE.Group(),
    cloth = netting.hung(n);
  group.add(built(h));
  if (cloth) group.add(cloth);
  return centred(group, true);
};
const gate = async (): Promise<THREE.Object3D> => {
  const { leaf, look } = await import("../courts/gate.ts");
  return centred(new THREE.Mesh(leaf(false), look));
};
const pitch = async (sport: PitchSport): Promise<THREE.Object3D> => {
  const { build } = await import("../pitches/build.ts"),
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
  const [{ build }, { loopOf }] = await Promise.all([import("../rinks/build.ts"), import("../rinks/turn.ts")]),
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
  const [{ pools: all }, { raised }] = await Promise.all([import("../rinks/pools.ts"), import("../rinks/pool.ts")]),
    found = all.find((one) => one.name === name);
  if (!found) throw new Error(`no pool ${name}`);
  return centred(raised(found, 0, flat).group, true);
};
const icecross = async (): Promise<THREE.Object3D> => {
  const [{ pieces }, { track }] = await Promise.all([import("../icecross/build.ts"), import("../icecross/course.ts")]),
    group = new THREE.Group();
  for (const piece of pieces(track)) group.add(piece);
  return centred(group);
};
const trail = async (): Promise<THREE.Object3D> => {
  const [{ ribbon, pisteSkin }, { covered }] = await Promise.all([
      import("../pistes/index.ts"),
      import("../pistes/lines.ts"),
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
  const things = await import("../beach/things.ts"),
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
  radius: number;
  height: number;
  make: () => Promise<THREE.Object3D>;
}
const entry = (
  key: string,
  name: string,
  radius: number,
  height: number,
  make: () => Promise<THREE.Object3D>,
): Entry => ({ key, name, radius, height, make });
const ENTRIES: Entry[] = [
  ...(Object.keys(courts.sports) as CourtSport[]).flatMap((sport) => {
    const far = courts.sports[sport].size[0] / 2 + 4;
    return [
      entry(`court-${sport}`, `${sport} court`, far, 8, () => court(sport, false)),
      entry(`court-fenced-${sport}`, `fenced ${sport} court`, far, 8, () => court(sport, true)),
      entry(`net-${sport}`, `${sport} net`, courts.sports[sport].size[1] / 2 + 1, 1.2, () => netOf(sport)),
    ];
  }),
  entry("gate", "court gate", 0.8, 2.9, gate),
  ...(Object.keys(pitches.bounds) as PitchSport[]).map((sport) =>
    entry(`pitch-${sport}`, `${sport} ground`, Math.max(...PITCHES[sport]) / 2 + 2, 6, () => pitch(sport)),
  ),
  ...(Object.keys(rinks.kinds) as Rink["kind"][]).map((kind) =>
    entry(`rink-${kind}`, `outdoor ${kind === "board" ? "boarded" : kind} rink`, 19, 5, () => rink(kind)),
  ),
  ...pools.map(({ name }, k) => entry(`pool-${k + 1}`, `${name} pool`, 14, 2, () => pool(name))),
  entry("icecross", "ice cross course", 110, 20, icecross),
  entry("piste", "groomed ski trail", 10.5, 0.1, trail),
  ...Object.entries(BEACH).map(([shape, [label, radius, height]]) =>
    entry(`beach-${shape}`, label, radius, height, () => beach(shape as Shape)),
  ),
];

export const sportSource: Source = {
  name: "sport",
  list: async () =>
    ENTRIES.map(
      ({ key, name, radius, height }): Exhibit => ({
        id: `sport:${key}`,
        name,
        kind: key,
        group: "Sports grounds",
        source: "sport",
        radius,
        height,
      }),
    ),
  make: async (id) => {
    const found = ENTRIES.find((one) => `sport:${one.key}` === id);
    if (!found) throw new Error(`no sport exhibit ${id}`);
    return found.make();
  },
};
