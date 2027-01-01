import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { attribute, fwidth, mix, positionGeometry, smoothstep, step, texture, uniform, varying, vec3 } from "three/tsl";
import { Surface } from "../../draw/blocks/surface.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { chillOf, coated, oldWear, rowOf, wearOf, WORN } from "../../people/clothes";
import { MINE } from "../../people/mine";
import { past } from "../../core/past";
import { frame, isHers } from "../../people/frame.ts";
import { shiftOf } from "../../you/fitted.ts";
import { worn } from "../../you/recipe.ts";
import { chosen, who } from "../../you/who";
import { skies } from "../../sky/skies";
import { world } from "../../core/world";
import { along, ring } from "./cloth.ts";

export const WRIST = [0.575, 1.055, 0.076] as const;
const SHOULDER = [0.215, 1.378, 0.012] as const,
  ELBOW = [0.418, 1.22, -0.04] as const,
  UPPER = 1,
  LOWER = 2,
  SIDE = 4,
  ROUND = 20,
  ROWS = 34;
const SHIRT = new THREE.Color("#e9e4d8");
const NIGHT = vec3(0.34, 0.5, 0.78);
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type F = Node<"float">;
const paints = () => ({
  coat: uniform(new THREE.Color()),
  glove: uniform(new THREE.Color()),
  dim: uniform(1),
  dark: uniform(0),
  covered: uniform(0),
  gloved: uniform(0),
});
type Paints = ReturnType<typeof paints>;
const threads = (): F => {
  const weave = positionGeometry.mul(900),
    thread = weave.x.add(weave.y).sin().mul(weave.y.sub(weave.z).sin()),
    close = smoothstep(0.2, 1.4, fwidth(weave).length()).oneMinus();
  return thread.mul(close).mul(0.09).add(0.98) as unknown as F;
};
const cloth = ({ coat, dim }: Paints): Surface =>
  new Surface(
    "own sleeve",
    () => {
      const tint = varying(attribute<"vec2">("tint", "vec2")) as unknown as V2,
        shirt = vec3(SHIRT.r, SHIRT.g, SHIRT.b);
      return {
        look: "cloth",
        pixel: mix(vec3(coat.r, coat.g, coat.b), shirt, tint.y)
          .mul(tint.x)
          .mul(threads())
          .mul(dim) as unknown as V3,
      };
    },
    THREE.DoubleSide,
  );
const palm = ({ glove, covered, gloved, dark }: Paints, bare: THREE.TextureNode): Surface =>
  new Surface("own hand", () => {
    const joints = attribute<"vec4">("skinIndex", "vec4"),
      shares = attribute<"vec4">("skinWeight", "vec4"),
      hand = varying(shares.dot(step(2.5, joints.mod(4)))) as unknown as F,
      on = gloved.mul(step(0.3, hand)),
      seam = smoothstep(0.86, 0.9, positionGeometry.x.mul(420).add(positionGeometry.z.mul(260)).sin())
        .mul(step(hand, 0.8))
        .mul(0.35)
        .oneMinus();
    return {
      look: "skin",
      pixel: mix(bare.rgb, vec3(glove.r, glove.g, glove.b).mul(seam), on).mul(
        mix(vec3(1), NIGHT, dark),
      ) as unknown as V3,
      rough: mix(0.8, 0.62, on) as unknown as F,
      hole: covered.mul(step(hand, 0.12)).oneMinus() as unknown as F,
    };
  });
const arm = (side: 0 | 1, shirt: boolean, hers: boolean): THREE.BufferGeometry => {
  const flip = side ? -1 : 1,
    at = (p: readonly number[], bone: string): THREE.Vector3 => {
      const v = new THREE.Vector3(p[0], p[1], p[2]);
      if (hers) v.applyMatrix4(shiftOf(frame.bones.indexOf(bone)));
      v.x *= flip;
      return v;
    },
    path = new THREE.CatmullRomCurve3(
      [at(SHOULDER, "upperarm_l"), at(ELBOW, "lowerarm_l"), at(WRIST, "hand_l")],
      false,
      "centripetal",
    ),
    frames = path.computeFrenetFrames(ROWS, false),
    spots: number[] = [],
    tints: number[] = [],
    joints: number[] = [],
    shares: number[] = [],
    index: number[] = [],
    rows = along(shirt);
  for (const { u, r, tint, plain, shirt: white } of rows) {
    const k = Math.min(ROWS, Math.max(0, Math.round(Math.min(1, u) * ROWS))),
      mid = path
        .getPointAt(Math.min(1, u))
        .addScaledVector(frames.tangents[ROWS], Math.max(0, u - 1) * path.getLength()),
      fore = THREE.MathUtils.smoothstep(u, 0.4, 0.62);
    for (let q = 0; q < ROUND; q += 1) {
      const a = (q / ROUND) * Math.PI * 2,
        wide = plain ? r : r * ring(u, a);
      mid.toArray(spots, spots.length);
      const n = spots.length - 3,
        c = Math.cos(a) * wide,
        s = Math.sin(a) * wide * flip;
      for (let d = 0; d < 3; d += 1)
        spots[n + d] += frames.normals[k].getComponent(d) * c + frames.binormals[k].getComponent(d) * s;
      tints.push(tint, white ? 1 : 0);
      joints.push(LOWER + SIDE * side, UPPER + SIDE * side, 0, 0);
      shares.push(fore, 1 - fore, 0, 0);
    }
  }
  for (let k = 0; k + 1 < rows.length; k += 1)
    if (!rows[k].ends)
      for (let q = 0; q < ROUND; q += 1) {
        const a = k * ROUND + q,
          b = k * ROUND + ((q + 1) % ROUND),
          c = a + ROUND,
          d = b + ROUND;
        index.push(a, b, c, b, d, c);
      }
  const g = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(spots, 3))
    .setAttribute("tint", new THREE.Float32BufferAttribute(tints, 2))
    .setAttribute("skinIndex", new THREE.Uint16BufferAttribute(joints, 4))
    .setAttribute("skinWeight", new THREE.Float32BufferAttribute(shares, 4))
    .setIndex(index);
  g.computeVertexNormals();
  return g;
};
export const sleeves = (
  arms: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>,
  skin: THREE.Texture,
): { bare: (map: THREE.Texture) => void; step: (night: number) => void; stow: () => void } => {
  const paint = paints(),
    print = texture(skin),
    look = cloth(paint),
    mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), look);
  arms.material = palm(paint, print);
  mesh.bindMode = THREE.DetachedBindMode;
  mesh.matrixAutoUpdate = mesh.frustumCulled = false;
  mesh.bind(arms.skeleton, arms.bindMatrix);
  arms.add(mesh);
  let asked = "",
    shirts = "",
    on = false;
  return {
    bare: (map) => {
      print.value = map;
    },
    step: (night) => {
      const { month } = world.get(),
        cold = chillOf(month, skies().snow),
        costume = worn(chosen()),
        era = past() && !costume,
        person = who(),
        row = rowOf(person),
        now = `${era} ${cold} ${person} ${costume?.id}`;
      if (now !== asked) {
        asked = now;
        on = era || costume !== null || coated(row, cold);
        const [coat, , leather, pieces] =
          costume?.wear ?? (era ? oldWear(person, row, cold, MINE.own) : wearOf(row, cold, MINE.own));
        paint.coat.value.set(coat);
        paint.glove.value.set(era ? 0x2e2721 : leather);
        paint.covered.value = Number(on);
        paint.gloved.value = Number(on && Boolean(pieces & WORN.gloves || (!costume && coated(row, cold))));
        const hers = isHers(person),
          cut = `${era} ${hers}`;
        if (shirts !== cut) {
          shirts = cut;
          mesh.geometry.dispose();
          mesh.geometry = mergeGeometries([arm(0, era, hers), arm(1, era, hers)]);
        }
      }
      paint.dark.value = night;
      paint.dim.value = 1 - 0.35 * night;
      mesh.visible = on;
    },
    stow: () => {
      arms.remove(mesh);
      mesh.geometry.dispose();
      look.dispose();
      arms.material.dispose();
    },
  };
};
