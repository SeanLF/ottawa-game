import * as THREE from "three";
import {
  attribute,
  float,
  mix,
  mx_fractal_noise_float,
  mx_noise_float,
  positionWorld,
  smoothstep,
  step,
  varying,
  vec3,
  type vec4,
} from "three/tsl";
import { past } from "../../../base/core/old-city-check.ts";
import { type Held, rowsOf } from "../../../base/drawing/batch.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { raise } from "../../ground/bridges/raised-surfaces.ts";
import type { Block } from "../../ground/city-blocks/block.ts";
import { heap } from "../../nature/water/extruded-banks.ts";
import { byBlock, sheet } from "../../nature/water/shallow-grid.ts";
import { built } from "../../nature/water/shore-meshes.ts";
import { surface } from "../../nature/water/surface-material.ts";
import { basined, holds, LEVEL, QUAY, ring } from "./canal-dock.ts";
import { rigging } from "./harbour.ts";
import { unwalled } from "./open-ground.ts";
import { edges, floors, type Run, timber, yard } from "./wharf.ts";

const CELL = 128,
  BARE = 2000,
  HOME = [Math.floor(430 / CELL), Math.floor(330 / CELL)] as const;
const trodden = Object.assign(
  new Surface("old quay ground", () => {
    const p = positionWorld.xz,
      how = varying(attribute<"vec4">("how", "vec4")) as unknown as ReturnType<typeof vec4>,
      slow = mx_fractal_noise_float(vec3(p.mul(0.31), 4), 3, 2, 0.5, 0.5).add(0.5),
      mid = mx_noise_float(p.mul(1.9)).mul(0.5).add(0.5),
      fine = mx_noise_float(p.mul(27)).mul(0.5).add(0.5),
      rim = how.x.add(slow.sub(0.5).mul(3.4)).add(mid.sub(0.5).mul(0.9)),
      earth = mix(vec3(0.15, 0.118, 0.085), vec3(0.285, 0.236, 0.176), slow.mul(0.55).add(mid.mul(0.45))).mul(
        fine.mul(0.44).add(0.78),
      ),
      cinder = mix(vec3(0.03, 0.028, 0.027), vec3(0.12, 0.108, 0.096), mid.mul(0.4).add(fine.mul(0.6))),
      dust = mix(vec3(0.3, 0.225, 0.13), vec3(0.44, 0.34, 0.205), mid.mul(0.5).add(fine.mul(0.5))),
      grass = mix(vec3(0.088, 0.128, 0.036), vec3(0.215, 0.222, 0.082), mid).mul(fine.mul(0.56).add(0.72)),
      patch = slow.add(mid.mul(0.12)),
      mixed = mix(
        mix(earth, cinder, how.z.mul(smoothstep(0.36, 0.6, patch))),
        dust,
        how.w.mul(0.75).mul(smoothstep(0.42, 0.66, patch)),
      ),
      wild = mx_noise_float(p.mul(0.23).add(21)).mul(0.5).add(0.5),
      green = float(1)
        .sub(smoothstep(0.2, 1.4, rim))
        .mul(0.8)
        .max(
          smoothstep(0.6, 0.72, wild)
            .mul(0.7)
            .mul(smoothstep(3, 7, how.y)),
        ),
      pixel = mix(mixed, grass, green),
      hole = step(0, rim).mul(step(0.05, how.y));
    return { look: "gravel", pixel, hole };
  }),
  { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 },
);
const laid = new Set<string>();
let drawn = "";
const floored = (runs: readonly Run[]): void => {
  const key = runs.map(({ wide, nodes }) => `${wide} ${nodes[0].s.toFixed(1)} ${nodes.at(-1)!.s.toFixed(1)}`).join();
  drawn = key;
  if (laid.has(key)) return;
  laid.add(key);
  raise(floors(runs), [], {
    alone: true,
    stands: () => past((HOME[0] + 0.5) * CELL, (HOME[1] + 0.5) * CELL) && drawn === key,
  });
};
export const basin = (scene: THREE.Scene) => {
  const wets = new Map<Block, Block["wet"]>(),
    opened = new Map<Held, Float32Array>();
  let group: THREE.Group | null = null;
  const sink = (): void => {
    if (!group) return;
    scene.remove(group);
    for (const m of group.children) (m as THREE.Mesh).geometry.dispose();
    group = null;
  };
  const open = (block: Block): void => {
    for (const h of block.held) {
      const { geometry } = h.bed;
      if (!geometry.hasAttribute("tell") || !geometry.hasAttribute("look")) continue;
      const at = rowsOf(h, "position") as Float32Array,
        was = Float32Array.from(at),
        { vertexStart, vertexCount, indexStart, indexCount } = h.bed.getGeometryRangeAt(h.geometry)!;
      if (
        !unwalled(
          at,
          Array.from(
            (geometry.index!.array as Uint32Array).subarray(indexStart, indexStart + indexCount),
            (k) => k - vertexStart,
          ),
        )
      )
        continue;
      opened.set(h, was);
      sent(h, vertexStart, vertexCount);
    }
  };
  const sent = (h: Held, from: number, many: number): void => {
    const at = h.bed.geometry.getAttribute("position") as THREE.BufferAttribute;
    at.addUpdateRange(from * 3, many * 3);
    at.needsUpdate = true;
  };
  return {
    lay: (block: Block, around: readonly Block[]): void => {
      const { i, j } = block;
      if (!basined(i, j)) return;
      if (!wets.has(block)) {
        const was = block.wet;
        wets.set(block, was);
        block.wet = (x, y) => was?.(x, y) ?? (holds(x, y) ? LEVEL : null);
        open(block);
      }
      if (i !== HOME[0] || j !== HOME[1]) return;
      sink();
      const canal = (x: number, y: number): boolean => {
          const b = around.find((q) => q.i === Math.floor(x / CELL) && q.j === Math.floor(y / CELL)),
            was = b && (wets.has(b) ? wets.get(b) : b.wet);
          return (was?.(x, y) ?? null) !== null;
        },
        runs = edges(canal),
        h = heap(),
        places = runs.flatMap((r) => r.nodes);
      timber(h, runs);
      rigging(h);
      floored(runs);
      group = new THREE.Group();
      group.name = "canal basin";
      for (const tris of byBlock([ring.map(([x, y]): [number, number] => [x, y])]).values()) {
        const { rows, index } = sheet(tris, (x, y) => {
          const far = places.reduce((least, p) => Math.min(least, Math.hypot(p.x - x, p.y - y)), 40);
          return [LEVEL + 0.01, far, 1, 0, BARE, BARE, QUAY - LEVEL];
        });
        group.add(surface(rows, index, []));
      }
      const { at, how, index } = yard(canal),
        g = new THREE.BufferGeometry().setIndex(index);
      g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
        .setAttribute(
          "normal",
          new THREE.Float32BufferAttribute(
            at.map((_, k) => Number(k % 3 === 1)),
            3,
          ),
        )
        .setAttribute("how", new THREE.Float32BufferAttribute(how, 4));
      group.add(built(h), Object.assign(new THREE.Mesh(g, trodden), { name: "quay ground", receiveShadow: true }));
      scene.add(group);
    },
    lift: (block: Block): void => {
      if (!wets.has(block)) return;
      block.wet = wets.get(block);
      wets.delete(block);
      for (const h of block.held) {
        const was = opened.get(h);
        opened.delete(h);
        if (was && h.instance >= 0) {
          rowsOf(h, "position").set(was);
          const { vertexStart, vertexCount } = h.bed.getGeometryRangeAt(h.geometry)!;
          sent(h, vertexStart, vertexCount);
        }
      }
      if (block.i === HOME[0] && block.j === HOME[1]) sink();
    },
  };
};
