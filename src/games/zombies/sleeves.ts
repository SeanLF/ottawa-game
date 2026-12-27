import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { chillOf, coated, oldWear, rowOf, wearOf, WORN } from "../../people/clothes";
import { MINE } from "../../people/mine";
import { past } from "../../core/past";
import { frame, isHers } from "../../you/fit.ts";
import { shiftOf } from "../../you/fitted.ts";
import { worn } from "../../you/recipe.ts";
import { chosen, who } from "../../you/who";
import { skies } from "../../sky/skies";
import { world } from "../../core/world";
import { along, ring } from "./cloth.ts";

/** Where the limbs lie in the model of his arms, in metres; the left ones, the right are their mirror. The joints are those of the bones clavicle, upperarm, lowerarm and hand of each side, see moves.mjs. */
export const WRIST = [0.575, 1.055, 0.076] as const;
const SHOULDER = [0.215, 1.378, 0.012] as const,
  ELBOW = [0.418, 1.22, -0.04] as const,
  UPPER = 1,
  LOWER = 2,
  SIDE = 4,
  ROUND = 20,
  ROWS = 34;
const SHIRT = new THREE.Color("#e9e4d8"),
  white = new THREE.Color(1, 1, 1);
const handy =
  "float handed = 0.0; for (int q = 0; q < 4; q += 1) handed += skinWeight[q] * step(2.5, mod(skinIndex[q], 4.0));";
/** One arm of a coat: wide at the elbow, with folds where it bends, a cuff that is turned back, and in the 1890s a finger of shirt that looks out. `side` is 0 for the left. */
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
/** The clothes on the arms that he sees before his own eyes: the same coat and gloves that others see on him. */
export const sleeves = (
  arms: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>,
): { mesh: THREE.SkinnedMesh; step: (night: number) => void; stow: () => void } => {
  const tone = { value: new THREE.Color() },
    glove = { value: new THREE.Color() },
    wears = { value: new THREE.Vector2() },
    look = new THREE.MeshStandardMaterial({ roughness: 0.93, side: THREE.DoubleSide }),
    mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), look);
  look.customProgramCacheKey = () => "sleeve";
  look.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTone: tone, uShirt: { value: SHIRT } });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 tint; varying vec2 vTint; varying vec3 vCloth;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTint = tint; vCloth = position;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uTone; uniform vec3 uShirt; varying vec2 vTint; varying vec3 vCloth;",
      )
      .replace(
        "#include <color_fragment>",
        "ploughed = 1.0; vec3 weaveS = vCloth * 900.0; float threadS = sin(weaveS.x + weaveS.y) * sin(weaveS.y - weaveS.z), nearS = 1.0 - smoothstep(0.2, 1.4, length(fwidth(weaveS))); diffuseColor.rgb *= mix(uTone, uShirt, vTint.y) * vTint.x * (0.94 + 0.10 * snowN(vCloth.xy * 60.0) + 0.09 * threadS * nearS);",
      );
  };
  arms.material.customProgramCacheKey = () => "gloved";
  arms.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGlove: glove, uWears: wears });
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec2 uWears; varying float vHanded; varying vec3 vCloth;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\n${handy}\nvHanded = handed; vCloth = position; transformed += normal * mix(-0.006 * uWears.x, 0.0026 * uWears.y, smoothstep(0.35, 0.7, handed));`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uGlove; uniform vec2 uWears; varying float vHanded; varying vec3 vCloth;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nif (uWears.x > 0.5 && vHanded < 0.12) discard; ploughed = 1.0; float gloved = uWears.y * step(0.3, vHanded); diffuseColor.rgb = mix(diffuseColor.rgb, uGlove * (0.86 + 0.22 * snowN(vCloth.xy * 240.0)) * (1.0 - 0.35 * smoothstep(0.86, 0.9, sin(vCloth.x * 420.0 + vCloth.z * 260.0)) * step(vHanded, 0.8)), gloved);",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, gloved);",
      );
  };
  mesh.bindMode = THREE.DetachedBindMode;
  mesh.matrixAutoUpdate = mesh.frustumCulled = false;
  mesh.bind(arms.skeleton, arms.bindMatrix);
  arms.add(mesh);
  let asked = "",
    shirts = "",
    on = false;
  return {
    mesh,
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
        tone.value.set(coat);
        glove.value.set(era ? 0x2e2721 : leather);
        wears.value.set(on ? 1 : 0, on && (pieces & WORN.gloves || (!costume && coated(row, cold))) ? 1 : 0);
        const hers = isHers(person),
          cut = `${era} ${hers}`;
        if (shirts !== cut) {
          shirts = cut;
          mesh.geometry.dispose();
          mesh.geometry = mergeGeometries([arm(0, era, hers), arm(1, era, hers)]);
        }
      }
      look.color.copy(white).multiplyScalar(1 - 0.35 * night);
      mesh.visible = on;
    },
    stow: () => {
      arms.remove(mesh);
      mesh.geometry.dispose();
      look.dispose();
    },
  };
};
