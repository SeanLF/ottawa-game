import * as THREE from "three";
import { pinned } from "../../../base/drawing/shader-nodes/billboard.ts";
import { flagMaterial, isFlagShape } from "../../../base/drawing/shader-nodes/flag.ts";
import { SKINNED } from "../fountains/fountain-materials.ts";
import { type Lit, lamps } from "./lamps.ts";
import { ink, NONE, withSlot } from "./lettering.ts";
import { flare, material } from "./look.ts";
import { FLARE, POOL } from "./part-layout.ts";
import { castTo, levelAt } from "./random-picks.ts";
import type { Level, Shape } from "./shape-catalogue.ts";

export interface Group {
  shape: string;
  reach: number;
  near: number;
  places: Float32Array;
  tones: Float32Array;
  count: number;
  city: 0 | 1 | 2;
  months: number;
  old?: boolean;
  words?: string[];
  lightDown?: boolean;
  lightHeight?: number;
  lightEdge?: boolean;
}
interface Bed {
  mesh: THREE.InstancedMesh;
  tone: THREE.InstancedBufferAttribute;
  room: number;
  cast: number;
  high: number;
  moved: () => void;
}
const START = 32,
  LIGHT = {
    [FLARE]: flare,
  } as const,
  isLight = (shape: string): shape is keyof typeof LIGHT => shape in LIGHT;
const skinOf = (shape: string): THREE.Material | THREE.Material[] =>
  isFlagShape(shape) ? flagMaterial() : (SKINNED[shape] ?? material);
export const stage = (scene: THREE.Scene, shapes: Map<string, Shape>) => {
  const beds = new Map<string, Bed>(),
    flat: Record<string, THREE.BufferGeometry> = {
      [FLARE]: new THREE.PlaneGeometry(1, 1),
      [POOL]: new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2),
    },
    names = ink(),
    burning = lamps(scene);
  const bed = (shape: string, level: Level, need: number): Bed | null => {
    const key = `${shape}-${level}`,
      had = beds.get(key),
      light = isLight(shape) ? LIGHT[shape] : null,
      from = isLight(shape) ? flat[shape] : shapes.get(shape)?.[level];
    if (!from || (had && had.room >= need)) return had ?? null;
    if (had) {
      scene.remove(had.mesh);
      had.mesh.geometry.dispose();
      had.mesh.dispose();
    }
    const room = Math.max(START, Math.ceil(need * 1.5)),
      g = new THREE.BufferGeometry(),
      tone = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4),
      mesh = new THREE.InstancedMesh(g, skinOf(shape), room);
    for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a);
    g.setIndex(from.index);
    g.groups = from.groups;
    g.boundingBox = from.boundingBox?.clone() ?? null;
    g.boundingSphere = from.boundingSphere?.clone() ?? null;
    g.setAttribute("tone", tone);
    Object.assign(mesh, {
      matrixAutoUpdate: false,
      matrixWorldAutoUpdate: false,
      frustumCulled: !light,
      visible: false,
      receiveShadow: !light,
      name: key,
      ...light,
    });
    const moved = shape === FLARE ? pinned(mesh) : () => {};
    scene.add(mesh);
    from.computeBoundingBox();
    const made: Bed = { mesh, tone, room, cast: 0, high: from.boundingBox?.max.y ?? 0, moved };
    let all = 0;
    mesh.onBeforeShadow = () => {
      all = mesh.count;
      mesh.count = made.cast;
    };
    mesh.onAfterShadow = () => {
      mesh.count = all;
    };
    beds.set(key, made);
    return made;
  };
  const show = (
    groups: Iterable<Group>,
    x: number,
    y: number,
    lift: number,
    stands: (of: Pick<Group, "city" | "months" | "old">, x: number, y: number) => boolean,
  ): number => {
    const picks = new Map<string, { shape: string; level: Level; list: [Group, number, number][] }>();
    const lit: Lit[] = [];
    let shown = 0;
    names.next();
    for (const g of groups) {
      for (let k = 0; k < g.count; k += 1) {
        const px = g.places[k * 16 + 12],
          py = -g.places[k * 16 + 14],
          far = Math.hypot(px - x, py - y, lift);
        if (far > g.reach || !stands(g, px, py)) continue;
        if (g.shape === POOL) {
          lit.push({
            places: g.places,
            tones: g.tones,
            k,
            far,
            height: g.lightHeight,
            ...(g.lightDown && { down: true }),
          });
          continue;
        }
        const level = levelAt(far, g.near, shapes.get(g.shape)?.speck !== undefined),
          key = `${g.shape}-${level}`,
          pick = picks.get(key) ?? { shape: g.shape, level, list: [] };
        if (!pick.list.length) picks.set(key, pick);
        pick.list.push([g, k, far]);
        shown += 1;
      }
    }
    burning.place(lit);
    for (const [key, b] of beds)
      if (!picks.has(key)) {
        b.mesh.count = 0;
        b.mesh.visible = false;
      }
    for (const { shape, level, list } of picks.values()) {
      const near = level === "near",
        solid = level !== "speck" && !isLight(shape) && !Array.isArray(SKINNED[shape]),
        b = bed(shape, level, list.length);
      if (!b) continue;
      const at = b.mesh.instanceMatrix.array,
        tone = b.tone.array,
        to = castTo(b.high),
        casts = solid ? list.filter(([, , far]) => far < to) : [],
        rest = casts.length ? list.filter(([, , far]) => far >= to) : list;
      b.cast = casts.length;
      b.mesh.castShadow = casts.length > 0;
      [...casts, ...rest].forEach(([g, k], n) => {
        at.set(g.places.subarray(k * 16, k * 16 + 16), n * 16);
        tone.set(g.tones.subarray(k * 4, k * 4 + 4), n * 4);
        if (g.words) tone[n * 4] = near ? names.slot(g.words[k]) : NONE;
      });
      b.mesh.count = list.length;
      b.moved();
      if (b.mesh.frustumCulled) b.mesh.computeBoundingSphere();
      b.mesh.visible = true;
      for (const a of [b.mesh.instanceMatrix, b.tone]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, list.length * a.itemSize);
        a.needsUpdate = true;
      }
    }
    return shown;
  };
  const loose = (shape: string, tone: Float32Array, word?: string): THREE.InstancedMesh | null => {
    const light = isLight(shape),
      from = light ? flat[shape] : shape === POOL ? flat[POOL] : shapes.get(shape)?.near,
      inkTone = word ? withSlot(tone, names.slot(word, true)) : tone.slice();
    if (!from) return null;
    const g = new THREE.BufferGeometry(),
      materialOf =
        shape === POOL
          ? new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })
          : light
            ? (LIGHT[shape] as unknown as THREE.Material)
            : skinOf(shape),
      mesh = new THREE.InstancedMesh(g, materialOf, 1);
    if (shape === POOL) {
      (mesh.material as THREE.MeshBasicMaterial).color.setRGB(inkTone[0], inkTone[1], inkTone[2]);
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.35, inkTone[3]);
    }
    for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a as THREE.BufferAttribute);
    g.setIndex(from.index);
    g.groups = from.groups;
    g.boundingBox = from.boundingBox?.clone() ?? null;
    g.boundingSphere = from.boundingSphere?.clone() ?? null;
    g.setAttribute("tone", new THREE.InstancedBufferAttribute(inkTone, 4));
    Object.assign(mesh, { frustumCulled: !light, receiveShadow: !light, castShadow: !light, name: `${shape}-loose` });
    if (mesh.frustumCulled) mesh.computeBoundingSphere();
    scene.add(mesh);
    return mesh;
  };
  return {
    show,
    glow: burning.glow,
    beds,
    loose,
    lights: isLight,
    skin: (shape: string): THREE.BufferGeometry | null => (isLight(shape) ? null : (shapes.get(shape)?.near ?? null)),
  };
};
