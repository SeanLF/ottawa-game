import * as THREE from "three";
import type { Pane } from "../crash/panes.ts";
import type { Front } from "../crash/windows";
import { styleOf } from "../buildings/signs";
import type { Segment } from "./plan";
import { paged, type Premise } from "./premises";
import table from "./premises.json";
import { Shell, type Tint } from "./shell";

const {
    pier: PIER,
    door: { open: OPEN, high: HIGH, out: OUT },
    layout: { sill: SILL },
  } = table,
  POST = 0.07,
  DEEP = 0.12,
  FOOT = 0.45,
  WIDE = 1.9,
  MID = -OUT - DEEP / 2 + 0.03;
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
  LEAST = 0.03;
/** The timber of its frame and its door: always the same for the same shop. */
export const timberOf = ({ seed }: Pick<Premise, "seed">): Tint => {
  const { r, g, b } = new THREE.Color(table.timber[(seed >>> 11) % table.timber.length]);
  return [r, g, b];
};
/** The colour of its board; a black one gets a little light, so that the frame has edges. */
const toneOf = (p: Pick<Premise, "sort" | "name">): Tint => {
  const [r, g, b] = styleOf(p.sort, p.name).board as unknown as Tint;
  return [Math.max(LEAST, r), Math.max(LEAST, g), Math.max(LEAST, b)];
};
/** Its glass, in metres of the city: all of it with the door, and each pane between two posts. */
export const glassOf = (p: Premise): Front => {
  const c = Math.cos(p.facing),
    s = Math.sin(p.facing),
    low = p.street + SILL + 0.1,
    top = p.street + p.head,
    long = p.half - PIER - OPEN - POST,
    n = Math.max(1, Math.round(long / WIDE));
  const pane = (from: number, to: number): Pane => {
    const [x, y] = paged(p, (from + to) / 2, MID - DEEP / 4);
    return { x, y, z: (low + top) / 2, ax: s, ay: -c, wide: Math.abs(to - from) / 2, high: (top - low) / 2 };
  };
  return {
    whole: pane(PIER - p.half, p.half - PIER),
    panes: [-1, 1].flatMap((e) =>
      Array.from({ length: n }, (_, k) =>
        pane(e * (OPEN + POST + (long * k) / n), e * (OPEN + POST + (long * (k + 1)) / n)),
      ),
    ),
  };
};
/** What stands before the wall of a shop that he can walk into: posts, the panel under the glass and the bar over the door, as one shape. The board with its name stays that of the house. */
export const storefront = (p: Premise, material: THREE.Material = paint): THREE.Mesh => {
  const { half: H, street, head } = p,
    s = new Shell(),
    tone = timberOf(p),
    bay = H - PIER,
    line = (a: number, b: number, y = MID): Segment => [...paged(p, a, y), ...paged(p, b, y)],
    top = street + head,
    light: Tint = [tone[0] * 1.25, tone[1] * 1.25, tone[2] * 1.25];
  s.box(line(-H - table.side / 2, H + table.side / 2), top - 0.03, top + 0.1, DEEP + 0.03, toneOf(p));
  s.box(line(-OPEN, OPEN), street + HIGH, street + HIGH + POST, DEEP - 0.03, tone);
  for (const e of [-1, 1]) {
    s.box(line(e * bay, e * (H + table.side / 2)), street - FOOT, top, DEEP, tone);
    s.box(line(e * OPEN, e * (OPEN + POST)), street - FOOT, top, DEEP - 0.02, tone);
    s.box(line(e * (OPEN + POST), e * bay), street - FOOT, street + SILL + 0.06, DEEP - 0.02, tone);
    s.box(line(e * (OPEN + POST), e * bay), street + SILL + 0.06, street + SILL + 0.1, DEEP + 0.05, light);
    const long = bay - OPEN - POST,
      n = Math.max(1, Math.round(long / WIDE));
    for (let k = 1; k < n; k += 1) {
      const x = OPEN + POST + (long * k) / n;
      s.box(line(e * (x - 0.025), e * (x + 0.025)), street + SILL + 0.1, top, DEEP - 0.05, tone);
    }
  }
  const m = s.mesh(material);
  m.castShadow = m.receiveShadow = true;
  return m;
};
