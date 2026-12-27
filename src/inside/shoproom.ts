import * as THREE from "three";
import { Mason, type Side } from "./mason";
import { coloursOf, sillAt } from "./layout";
import type { Point, Segment } from "./plan";
import { paged, type Premise } from "./premises";
import table from "./premises.json";
import { drawn } from "./relief";
import { storefront } from "./shopfront";
import type { Tint } from "./shell";

const {
    pier: PIER,
    door: { open: OPEN, out: OUT },
    layout: { sill: SILL },
    panel: PANEL,
  } = table,
  THICK = 0.22,
  FOOT = 0.1,
  LAMP = 2.6,
  HANG = 0.34;
const WOOD: Tint = [0.2, 0.1, 0.045],
  CEILING: Tint = [0.95, 0.92, 0.85],
  REAR = 0.74,
  BOARDS = 1.5,
  BRASS: Tint = [0.5, 0.33, 0.13],
  SHADE: readonly Side[] = [
    [0.03, 0.2],
    [0.05, 0.18],
    [0.19, 0],
    [0.18, 0],
  ],
  BULB: readonly Side[] = [
    [0.17, 0.012],
    [0.001, 0.0],
  ];
const plain = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.86 }),
  bright = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  floors = new Map<string, THREE.MeshStandardMaterial>();
const tint = (c: string): Tint => {
    const { r, g, b } = new THREE.Color(c);
    return [r, g, b];
  },
  times = (c: Tint, k: number): Tint => [c[0] * k, c[1] * k, c[2] * k];
const floorOf = (kind: "wood" | "slabs"): THREE.MeshStandardMaterial => {
  const had =
    floors.get(kind) ??
    new THREE.MeshStandardMaterial({ vertexColors: true, map: drawn(kind), roughness: kind === "wood" ? 0.5 : 0.38 });
  floors.set(kind, had);
  return had;
};
/** How bright the lamps of all shops are now. */
export const lampsAt = (night: number): void => {
  bright.color.setRGB(1, 0.86, 0.66).multiplyScalar(1.1 + 0.45 * night);
};

/** The empty room behind a shop front: floor, walls, ceiling, the sill of the window, and lamps that hang from the ceiling. */
export const shell = (p: Premise): THREE.Group => {
  const { half: H, deep: D, street, high, head } = p,
    { wall, floor, tone } = coloursOf(p),
    paint = tint(wall),
    room = new Mason(),
    ground = new Mason(),
    lamps = new Mason(),
    all = new THREE.Group(),
    line = (ax: number, ay: number, bx: number, by: number): Segment => [...paged(p, ax, ay), ...paged(p, bx, by)],
    top = street + high,
    bay = H - PIER;
  const ring: Point[] = [paged(p, -H, -OUT), paged(p, H, -OUT), paged(p, H, D), paged(p, -H, D)];
  ground.plate({ outer: ring, holes: [] }, street, true, tint(tone), BOARDS, p.facing);
  room.plate({ outer: ring, holes: [] }, top, false, CEILING);
  for (const [w, k] of [
    [line(-H, -OUT, -H, D), 1],
    [line(-H, D, H, D), REAR],
    [line(H, D, H, -OUT), 1],
  ] as const)
    room.wall(w, street, top, times(paint, k));
  for (const w of [
    line(-H + 0.012, sillAt, -H + 0.012, D),
    line(-H, D - 0.012, H, D - 0.012),
    line(H - 0.012, D, H - 0.012, sillAt),
  ]) {
    room.box(w, street, street + FOOT, 0.03, WOOD);
    if (p.kind.use !== "shop") {
      room.box(w, street + FOOT, street + PANEL, 0.012, times(paint, 0.55));
      room.box(w, street + PANEL, street + PANEL + 0.05, 0.04, times(WOOD, 1.6));
    }
    room.box(w, top - 0.09, top, 0.05, times(CEILING, 0.9));
  }
  room.box(line(-H, THICK / 2 - 0.05, H, THICK / 2 - 0.05), street + head, top, THICK, paint);
  for (const s of [-1, 1]) {
    room.box(line(s * (bay + PIER / 2), -0.05, s * (bay + PIER / 2), THICK), street, top, PIER, paint);
    room.box(
      line(s * (OPEN + (H - OPEN) / 2), -0.04, s * (OPEN + (H - OPEN) / 2), sillAt),
      street,
      street + SILL,
      H - OPEN,
      times(WOOD, 1.9),
    );
  }
  const n = Math.max(1, Math.round((H * 2) / LAMP)),
    m = Math.max(1, Math.round((D - 1) / LAMP)),
    at = top - HANG;
  for (let i = 0; i < n; i += 1)
    for (let j = 0; j < m; j += 1) {
      const spot = paged(p, -H + (H * 2 * (i + 0.5)) / n, 1 + ((D - 1) * (j + 0.5)) / m);
      room.turned(spot, at, SHADE, BRASS, 16);
      room.turned(
        spot,
        at + 0.19,
        [
          [0.008, 0],
          [0.008, HANG - 0.19],
        ],
        WOOD,
        6,
      );
      lamps.turned(spot, at, BULB, [1, 1, 1], 16);
    }
  all.add(ground.mesh(floorOf(floor)), room.mesh(plain), lamps.mesh(bright), storefront(p, plain));
  return all;
};
