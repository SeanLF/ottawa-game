import * as THREE from "three";
import { cityOf, shows } from "../../../base/city-styles/city.ts";
import { family } from "../../../base/contracts/material-looks.ts";
import type { Pattern, Plan } from "../../../base/contracts/paving.ts";
import patterns from "../../../base/contracts/paving-patterns.json" with { type: "json" };
import { CELL, me, opaque, stands, uni } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { meshesIn } from "../../../base/drawing/bundle-eligibility.ts";
import { oneCopy } from "../../../base/drawing/free-after-upload.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { setFloor } from "../../rendering/road-textures.ts";
import { facet } from "../bridges/ribbon-geometry.ts";
import type { Block } from "../city-blocks/block.ts";
import { within } from "../stone-paving/paving-patterns.ts";
import { laid, rounded } from "./kerb-contours.ts";
import { kerbing } from "./kerbs.ts";

const OVER = 0.03,
  SNOW = 0.3,
  FINE = 8,
  TURN = 0.5236,
  KERB = 3.984375,
  SEEN = 700;
type Made = Map<Pattern, { at: Float32Array; uv: Float32Array }>;
const loader = new THREE.TextureLoader();
const picture = (name: string, colour: boolean): THREE.Texture => {
  const t = loader.load(`/paving/${name}.webp`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = FINE;
  t.flipY = false;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
export const material = (name: Pattern) => {
  const row = patterns[name],
    file = "picture" in row ? row.picture : name;
  return named(
    family("paving", name),
    new THREE.MeshStandardMaterial({
      color: row.tint,
      map: picture(file, true),
      normalMap: picture(`${file}-n`, false),
      roughnessMap: picture(`${file}-r`, false),
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
  );
};
const reaches = ({ districts }: Plan, x0: number, y0: number): boolean =>
  Object.values(districts).some((ring) => within(ring, x0 + CELL / 2, y0 + CELL / 2) > -CELL * 0.71);
const lay = async (plan: Plan, block: Block): Promise<Made> => {
  const read = (file: Blob | null) => (file ? opaque(file, false, { flip: false }) : null),
    [drive, pave, mask] = await Promise.all([
      read(block.pictures.drive),
      read(block.pictures.pave),
      read(block.pictures.mask),
    ]);
  const x0 = block.i * CELL,
    y0 = block.j * CELL;
  const sample = (map: THREE.DataTexture | null, channel: number, x: number, y: number): number => {
    if (!map) return 0;
    const { data, width, height } = map.image as { data: Uint8Array; width: number; height: number },
      u = Math.max(0, Math.min(width - 1, ((x - x0) / CELL) * width - 0.5)),
      v = Math.max(0, Math.min(height - 1, ((y - y0) / CELL) * height - 0.5)),
      a = Math.floor(u),
      b = Math.floor(v),
      s = u - a,
      t = v - b,
      at = (p: number, q: number) =>
        data[(Math.min(height - 1, q) * width + Math.min(width - 1, p)) * 4 + channel] / 255;
    return (
      (at(a, b) * (1 - s) + at(a + 1, b) * s) * (1 - t) + (at(a, b + 1) * (1 - s) + at(a + 1, b + 1) * s) * t - 0.50196
    );
  };
  const cos = Math.cos(TURN),
    sin = Math.sin(TURN),
    span = 15.94,
    ground = (x: number, y: number): [number, number, number] => {
      if (plan.ground === "mask") {
        const apron = rounded((p, q) => sample(mask, 1, p, q), x, y) * span;
        return [sample(mask, 0, x, y) * span, apron, apron];
      }
      return [
        sample(drive, 0, x, y) * block.kerb,
        rounded((p, q) => sample(pave, 0, p, q), x, y) * KERB,
        rounded((p, q) => sample(mask, 1, p, q), x, y),
      ];
    };
  return new Map(
    [...laid(plan, x0, y0, CELL, ground)].map(([pattern, flat]) => {
      const many = flat.length / 2,
        at = new Float32Array(many * 3),
        uv = new Float32Array(many * 2),
        { wide } = patterns[pattern];
      for (let k = 0; k < many; k += 1) {
        const x = flat[k * 2],
          y = flat[k * 2 + 1];
        at.set([x, facet(block.ground, block.n, x - x0, y - y0) + OVER, -y], k * 3);
        uv.set([(x * cos + y * sin) / wide, (y * cos - x * sin) / wide], k * 2);
      }
      return [pattern, { at, uv }];
    }),
  );
};
export const paving = (scene: THREE.Scene, blocks: Map<string, Block>) => {
  const made = new Map<Block, THREE.Group | null>(),
    materials = new Map<Pattern, THREE.Material>(),
    group = new THREE.Group();
  let plan: Plan | null = null,
    busy = false;
  group.name = "paving";
  scene.add(group);
  const kerb = kerbing(scene, blocks);
  const materialOf = (pattern: Pattern): THREE.Material => {
    const own = materials.get(pattern) ?? material(pattern);
    materials.set(pattern, own);
    return own;
  };
  const build = (parts: Made): THREE.Group => {
    const own = new THREE.Group();
    for (const [pattern, { at, uv }] of parts) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(at, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(oneCopy(g), materialOf(pattern));
      Object.assign(mesh, { receiveShadow: true, renderOrder: 3, name: `paving ${pattern}` });
      own.add(mesh);
    }
    group.add(stands(own, true));
    return own;
  };
  const drop = (block: Block): void => {
    const own = made.get(block);
    made.delete(block);
    own?.removeFromParent();
    for (const mesh of meshesIn(own)) mesh.geometry.dispose();
  };
  const away = (b: Block): number => Math.hypot((b.i + 0.5) * CELL - me.x, (b.j + 0.5) * CELL - me.y);
  const show = (): void => {
    kerb.show();
    const { style } = world.get(),
      own = shows(style, "old") ? null : cityOf(style).paving;
    setFloor(own?.floor ?? null);
    group.visible = own !== null && uni.uSeason.value.x <= SNOW;
    if (own && own !== plan) {
      plan = own;
      for (const block of [...made.keys()]) drop(block);
    }
    if (!own) return;
    for (const block of [...made.keys()]) if (block.gone || blocks.get(`${block.i},${block.j}`) !== block) drop(block);
    const next = busy
      ? undefined
      : [...blocks.values()]
          .filter((b) => !b.gone && !made.has(b) && away(b) < SEEN && reaches(own, b.i * CELL, b.j * CELL))
          .sort((a, b) => away(a) - away(b))[0];
    if (next) {
      busy = true;
      lay(own, next)
        .then(
          (m) => {
            if (plan === own) {
              made.set(next, build(m));
            }
          },
          (e) => {
            console.warn("no paving", next.i, next.j, String(e));
            if (plan === own) made.set(next, null);
          },
        )
        .finally(() => {
          busy = false;
        });
    }
  };
  const ready = (i: number, j: number): boolean => {
    const { style } = world.get(),
      own = shows(style, "old") ? null : cityOf(style).paving,
      block = blocks.get(`${i},${j}`);
    if (!own || !block || away(block) >= SEEN || !reaches(own, i * CELL, j * CELL)) return true;
    return own === plan && made.has(block);
  };
  return { show, ready };
};
