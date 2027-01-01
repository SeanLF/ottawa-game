import * as THREE from "three";
import { me } from "../core/core";
import { past } from "../core/past";
import { barriers, lay, nodesOf } from "../under/lay";
import { ASHLAR, BOARD, OAK, WHITE } from "../water/kinds";
import { built } from "../water/stone";
import { beam, BOTH, DREAM, heap, sweep, TODAY } from "../water/sweep";
import { finder, opened, type Through, type Walls } from "./open";
import { type Lamp, near } from "./lamps.ts";
import rules from "./through.json";

type Porch = Omit<Through, "ways" | "kind" | "whole" | "roof">;
const at = new THREE.Matrix4(),
  GLASS = 2,
  none = () => null;
const arched = (t: Through): boolean => rules.arched.includes(t.house),
  bare = (t: Through): boolean => rules.bare.includes(t.house) || arched(t);
const porches = new Map<number, Porch>();
let given: Through[] = [],
  more: Through[] = [],
  all: Through[] = [],
  sides: number[] = [],
  walled: number[] = [],
  free: (x: number, y: number) => Through | null = none,
  rooms: (x: number, y: number) => Through | null = none;
export const pierce = (list: Through[]): Through[] => {
  const known = new Set(list.map((t) => t.house));
  given = [
    ...list.map((t) => ({ ...t, ...porches.get(t.house) })),
    ...[...porches.values()]
      .filter((p) => !known.has(p.house))
      .map((p): Through => ({ ways: [], kind: "canopy", whole: false, roof: { v: [], t: [] }, ...p })),
  ];
  gather();
  return given;
};
export const porched = (p: Porch): void => {
  porches.set(p.house, p);
};
export const pierceMore = (list: Through[]): void => {
  more = [...more, ...list];
  gather();
};
const gather = (): void => {
  all = [...given, ...more];
  sides = all.flatMap((t) => barriers(t.walls));
  walled = all.filter((t) => !bare(t) || porches.has(t.house)).flatMap((t) => barriers(t.walls));
  free = finder(all, (t) => t.open);
  rooms = finder(all, (t) => t.room);
};
export const passes = (x: number, y: number): boolean => free(x, y) !== null;
export const lidAt = (x: number, y: number, z: number): number | null => {
  const t = rooms(x, y);
  return t && z < t.z ? t.z : null;
};
export const overAt = (x: number, y: number): number | null => free(x, y)?.z ?? null;
export const inner = (): number[] => (past() ? [] : me.dream ? sides : walled);
export const hollow = (given: Walls, own: readonly number[]): Walls => opened(given, own, all);
export const airy = (own: number): number | null =>
  all.some((t) => t.house === own && t.kind === "link") ? GLASS : null;
export const pierced = (own: number): boolean => all.some((t) => t.house === own);
export const columns = (x0: number, y0: number, wide: number) =>
  all
    .flatMap((t) => t.posts)
    .filter(([x, y]) => x >= x0 && x < x0 + wide && y >= y0 && y < y0 + wide)
    .map(([x, y, bottom, top]) => ({ x, y, r: rules.post / 2, span: { bottom, top }, dream: false }));

export const rooming = (scene: THREE.Object3D, list: Through[]): THREE.Group => {
  const group = new THREE.Group();
  scene.add(group);
  const h = heap(),
    { wide, tall, glow } = rules.lamp;
  const plain = list.filter((t) => !arched(t));
  for (const t of plain) {
    lay(h, t.roof, WHITE, TODAY);
    lay(h, t.roof, BOARD, DREAM);
    for (const n of t.walls)
      sweep(h, nodesOf(n), [{ a: [0, "level", 0], b: [0, "top", 0], kind: ASHLAR }], bare(t) ? DREAM : BOTH, 0);
    for (const [x, y, foot, top] of t.posts)
      for (const [kind, show] of [
        [WHITE, TODAY],
        [OAK, DREAM],
      ] as const)
        beam(h, [x - rules.post / 2, y, foot], [x + rules.post / 2, y, foot], rules.post, top - foot, kind, foot, show);
  }
  if (h.index.length) group.add(built(h));
  const lamp = new THREE.CylinderGeometry(wide / 2, wide / 2, tall, 20),
    light = new THREE.MeshBasicMaterial({ color: new THREE.Color(...(glow as [number, number, number])) });
  for (const spots of near(
    plain.flatMap((t) => t.lamps.map(([x, y]): Lamp => [x, y, t.z - tall / 2])),
    rules.lamp.apart,
  )) {
    const m = new THREE.InstancedMesh(lamp, light, spots.length);
    spots.forEach(([x, y, z], k) => {
      m.setMatrixAt(k, at.makeTranslation(x, z, -y));
    });
    m.computeBoundingSphere();
    group.add(m);
  }
  return group;
};
