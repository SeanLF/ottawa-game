import * as THREE from "three";
import { type Held, rowsOf } from "../draw/batch";
import type { Block } from "../city/block";
import { patch } from "../core/core";
import { past } from "../core/past";
import { raise } from "../bridge/raised";
import { byBlock, sheet } from "../water/sheet.ts";
import { built } from "../water/stone.ts";
import { surface } from "../water/surface.ts";
import { heap } from "../water/sweep.ts";
import { basined, holds, LEVEL, QUAY, ring } from "./dock.ts";
import { rigging } from "./harbour";
import { EARTH } from "./shader";
import { unwalled } from "./unwalled.ts";
import { edges, floors, type Run, timber, yard } from "./wharf.ts";

const CELL = 128,
  /** The water of a canal mirrors trees along its banks. Round the basin stand none: it mirrors the sky. */ BARE = 2000,
  HOME = [Math.floor(430 / CELL), Math.floor(330 / CELL)] as const;
/** Trodden earth round the basin, with cinders where coal lies and sawdust where boards lie. It ends in grass, ragged. */
const trodden = patch(
  new THREE.MeshStandardMaterial({
    roughness: 0.97,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  }),
  "old-quay",
  "attribute vec4 how; varying vec4 vHow2; varying vec2 vAtQ;",
  "vHow2 = how; vAtQ = vec2(position.x, -position.z);",
  `varying vec4 vHow2; varying vec2 vAtQ;${EARTH}`,
  {
    color_fragment: `float pxQ = length(fwidth(vAtQ)) + 1e-4, slowQ = fbm(vAtQ * 0.31 + 4.0), midQ = noise2(vAtQ * 1.9), fineQ = mix(0.5, noise2(vAtQ * 27.0), 1.0 - smoothstep(0.02, 0.12, pxQ)), rimQ = vHow2.x + 3.4 * (slowQ - 0.62) + 0.9 * (midQ - 0.5);
if (rimQ < 0.0 || vHow2.y < 0.05) discard;
vec3 earthQ = oldEarth(vAtQ, pxQ), cinderQ = mix(vec3(0.030, 0.028, 0.027), vec3(0.120, 0.108, 0.096), 0.4 * midQ + 0.6 * fineQ), dustQ = mix(vec3(0.300, 0.225, 0.130), vec3(0.440, 0.340, 0.205), 0.5 * midQ + 0.5 * fineQ), grassQ = mix(vec3(0.088, 0.128, 0.036), vec3(0.215, 0.222, 0.082), midQ) * (0.72 + 0.56 * fineQ);
earthQ = mix(earthQ, cinderQ, vHow2.z * smoothstep(0.36, 0.60, slowQ + 0.12 * midQ)); earthQ = mix(earthQ, dustQ, vHow2.w * 0.75 * smoothstep(0.42, 0.66, slowQ + 0.12 * midQ));
diffuseColor.rgb = mix(earthQ, grassQ, max(0.8 * (1.0 - smoothstep(0.2, 1.4, rimQ)), 0.7 * smoothstep(0.60, 0.72, fbm(vAtQ * 0.23 + 21.0)) * smoothstep(3.0, 7.0, vHow2.y)));`,
  },
);
/** He walks on the timber that is drawn: with more blocks round it the edge has other gaps, and each shape is laid down once. */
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
/** The basin itself: water, walls and quays. It is there while the block in its middle is one of the 1890s. */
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
  /** Takes away the walls of today's canal that would stand in the basin. They lie in the batch that all blocks share. */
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
