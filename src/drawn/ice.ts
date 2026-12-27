import * as THREE from "three";
import { patch } from "../core/core";
import type { Lantern } from "./lanterns.ts";

const MOST = 128,
  SIDES = 22;
/** What a spoon of dye does to a bucket of ice: rose, amber, a little green, pale blue, and one left clear. */
export const DYE =
  "vec3 dye(float k) { return k < 0.5 ? vec3(0.92, 0.42, 0.44) : k < 1.5 ? vec3(0.96, 0.62, 0.24) : k < 2.5 ? vec3(0.48, 0.76, 0.52) : k < 3.5 ? vec3(0.36, 0.60, 0.92) : vec3(0.74, 0.84, 0.92); }";
/** A bucket of coloured ice, hollow, with a candle in it: one draw call for all of them. Drawn after the street lamps' pools of light (order 12), which would otherwise lie over its foot, and from the candle outwards, so that the flame shows through the ice. */
export const ice = (scene: THREE.Scene) => {
  const cup = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.082, 0],
        [0.086, 0.012],
        [0.1, 0.188],
        [0.096, 0.2],
        [0.078, 0.2],
        [0.072, 0.19],
        [0.062, 0.06],
        [0.021, 0.055],
        [0.02, 0.09],
        [0.003, 0.091],
        [0.0075, 0.104],
        [0.004, 0.122],
        [0, 0.132],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      SIDES,
    ),
    kinds = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  cup.setAttribute("kind", kinds);
  const bands = cup.index!.array.length / 6 / SIDES,
    old = Array.from(cup.index!.array);
  cup.setIndex(
    Array.from(
      { length: bands * SIDES },
      (_, k) => ((k % SIDES) * bands + bands - 1 - Math.floor(k / SIDES)) * 6,
    ).flatMap((o) => old.slice(o, o + 6)),
  );
  const stuff = patch(
      new THREE.MeshStandardMaterial({ roughness: 0.12, transparent: true }),
      "icelantern",
      "attribute vec2 kind; varying vec2 vKind; varying vec3 vCup; varying vec2 vSpot;",
      "vKind = kind; vCup = position; vSpot = vec2(instanceMatrix[3].x, -instanceMatrix[3].z);",
      `varying vec2 vKind; varying vec3 vCup; varying vec2 vSpot; ${DYE}`,
      {
        color_fragment: `if (dreamAt(vSpot) < 0.6) discard; ploughed = 0.85; vec3 tint = dye(vKind.x); float r1 = length(vCup.xz), candle = step(r1, 0.0208) * step(0.056, vCup.y), flame = candle * step(0.0915, vCup.y), rim = smoothstep(0.178, 0.198, vCup.y), cloud = noise2(vCup.xz * 21.0 + vCup.y * vec2(9.0, 6.0) + vKind.y * 31.0), veil = 0.6 * smoothstep(0.35, 0.95, cloud) + 0.4 * smoothstep(0.80, 0.92, noise2(vCup.xz * 130.0 + vCup.y * vec2(90.0, 150.0)));
diffuseColor.rgb = mix(tint * tint * 0.62, vec3(0.80, 0.87, 0.93), 0.06 + 0.30 * veil + 0.45 * rim); if (candle > 0.5) diffuseColor.rgb = vec3(0.86, 0.80, 0.68);`,
        emissivemap_fragment: `float facing = saturate(dot(normal, normalize(vViewPosition))), flick = 0.92 + 0.08 * sin(uT * 7.0 + vKind.y * 40.0) * sin(uT * 3.1 + vKind.y * 17.0), inside = step(r1, 0.0785) * step(0.05, vCup.y), low1 = exp(-pow((vCup.y - 0.085) / 0.062, 2.0));
diffuseColor.a = candle > 0.5 ? 1.0 : mix(0.90, 0.44, facing * (1.0 - 0.5 * veil) * (1.0 - rim)); vec3 warm = vec3(1.0, 0.56, 0.20);
totalEmissiveRadiance = flame > 0.5 ? mix(vec3(0.25, 0.16, 0.07), vec3(2.2, 1.35, 0.55), uNight) : uNight * flick * (candle > 0.5 ? warm * 0.7 : warm * mix(vec3(1.0), tint, 0.65) * (0.04 + low1 * mix(0.16, 0.62, facing * facing) * (1.0 - 0.35 * veil) + inside * 0.22 * exp(-9.0 * (vCup.y - 0.05))) * (1.0 - 0.75 * rim));`,
      },
    ),
    all = new THREE.InstancedMesh(cup, stuff, MOST),
    place = new THREE.Matrix4();
  Object.assign(all, {
    name: "ice lanterns",
    frustumCulled: false,
    renderOrder: 12.5,
    castShadow: false,
    receiveShadow: true,
    count: 0,
    visible: false,
  });
  scene.add(all);
  return (list: readonly (Lantern & { z: number })[], on: boolean): void => {
    all.count = Math.min(MOST, list.length);
    all.visible = on && all.count > 0;
    for (let k = 0; k < all.count; k += 1) {
      const { x, y, z, up, hue, luck } = list[k],
        size = up ? 0.92 : 0.95 + 0.3 * luck;
      all.setMatrixAt(
        k,
        place
          .makeRotationY(luck * 40)
          .scale(new THREE.Vector3(size, size, size))
          .setPosition(x, z + up * 0.97, -y),
      );
      kinds.setXY(k, hue, luck);
    }
    all.instanceMatrix.needsUpdate = kinds.needsUpdate = true;
  };
};
