import * as THREE from "three";
import { createSkyscraperMaterial, SkyscraperGenerator } from "three/addons/generators/city/SkyscraperGenerator.js";
import { attribute, color, float, select } from "three/tsl";
import type { Material } from "three/webgpu";
import { me } from "../../../base/core/runtime-globals.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { quality } from "../../../base/quality/settings.ts";
import rules from "./closest-fronts.json" with { type: "json" };
import { closest, type Range } from "./closest-fronts.ts";
import { neonStrength } from "./neon-uniforms.ts";
import type { Piece } from "./tower-geometry.ts";

const GROWN = 0.99,
  MOVED = 6,
  BY_DAY = 0.25;
const LEDGE = 3;
const skins = (): Material[] =>
  rules.skins.map(({ wall, strip, glow }) => {
    const skin = createSkyscraperMaterial(color(wall), { weathering: false, relief: false }),
      ledge = attribute<"float">("partId", "float").sub(LEDGE).abs().lessThan(0.5),
      own = skin.emissiveNode as ReturnType<typeof color>;
    skin.emissiveNode = own.mul(now.night.mul(1 - BY_DAY).add(BY_DAY)).add(
      color(strip)
        .mul(select(ledge, float(glow), float(0)))
        .mul(now.night.mul(0.9).add(0.1)),
    );
    return skin;
  });
const meshOf = (p: Piece, skin: Material): THREE.Mesh => {
  const mesh = new SkyscraperGenerator(
    {
      seed: 1 + Math.floor(p.seed * 9999),
      footprint: { width: p.w, depth: p.d },
      totalHeight: p.h,
      chamferWidth: 0,
      setbackDepth: 0,
      acChance: 0.04,
    },
    skin,
  ).build();
  mesh.position.set(p.x, p.z, -p.y);
  mesh.rotation.y = p.turn;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.name = "tower near";
  mesh.updateMatrixWorld();
  return mesh;
};
export const towersNear = (pieces: readonly Piece[], size: THREE.InstancedBufferAttribute) => {
  const group = new THREE.Group(),
    made = new Map<number, THREE.Mesh>();
  let looks: Material[] | null = null,
    at = { x: Infinity, y: Infinity },
    level: ReturnType<typeof quality> | null = null,
    wanted: number[] = [];
  const box = (k: number, inset: number): void => {
    const { w, d, h, cut } = pieces[k];
    size.setXYZW(k, w - inset * 2, d - inset * 2, h - inset, cut);
    size.needsUpdate = true;
  };
  const drop = (k: number): void => {
    const mesh = made.get(k);
    if (!mesh) return;
    group.remove(mesh);
    mesh.geometry.dispose();
    made.delete(k);
    box(k, 0);
  };
  const stands = ({ anchors: [ax, ay, bx, by] }: Piece): boolean =>
    Math.min(neonStrength(ax, ay, "w"), neonStrength(bx, by, "w")) > GROWN;
  const rangeOf = (): Range => {
    const { towerReach, towers } = quality();
    return { reach: towerReach, most: towers, keep: rules.keep, tallest: rules.tallest };
  };
  const choose = (): void => {
    if (level === quality() && Math.hypot(at.x - me.x, at.y - me.y) <= MOVED) return;
    level = quality();
    at = { x: me.x, y: me.y };
    wanted = closest(pieces, at, rangeOf(), new Set(made.keys()));
  };
  return {
    group,
    step: (on: boolean): void => {
      if (!on) {
        for (const k of [...made.keys()]) drop(k);
        at = { x: Infinity, y: Infinity };
        return;
      }
      choose();
      for (const k of [...made.keys()]) if (!wanted.includes(k) || !stands(pieces[k])) drop(k);
      const next = wanted.find((k) => !made.has(k) && stands(pieces[k]));
      if (next === undefined) return;
      looks ??= skins();
      const mesh = meshOf(pieces[next], looks[Math.floor(pieces[next].tone * looks.length) % looks.length]);
      made.set(next, mesh);
      group.add(mesh);
      box(next, rules.inset);
    },
  };
};
