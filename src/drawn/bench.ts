import { snowCover } from "../draw/blocks/weather.ts";
import { sineNode } from "../core/chance.ts";
import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  atan,
  float,
  mix,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  referenceAttribute,
  smoothstep,
  step,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { box as shapeBox } from "../draw/shape.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { dreamAt } from "../draw/blocks/dream.ts";
import { uSeason } from "../core/values.ts";
import type { Bench } from "./fixtures.ts";

const MOST = 16,
  LONG = 1.8;
const box = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  lean: number,
  slat: number,
): THREE.BufferGeometry => {
  const g = shapeBox([w, h, d], { at: [x, y, z], turn: [lean, 0, 0] });
  return g.setAttribute("slat", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(slat), 1));
};
const heap = (w: number, d: number, y: number, z: number, thick: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, 1, d, 26, 1, 6),
    at = g.attributes.position,
    round = (t: number) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 5)));
  for (let k = 0; k < at.count; k += 1) {
    const x = at.getX(k),
      q = at.getZ(k),
      top = at.getY(k) > 0;
    at.setXYZ(
      k,
      x,
      top
        ? thick *
            (0.12 + 0.88 * round((2 * x) / w) * round((2 * q) / d)) *
            (1 + 0.12 * Math.sin(x * 9) + 0.08 * Math.sin(x * 23 + q * 11))
        : -0.004,
      q,
    );
  }
  g.computeVertexNormals();
  return g.translate(0, y, z).setAttribute("slat", new THREE.BufferAttribute(new Float32Array(at.count).fill(-2), 1));
};
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const season = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
  const { x, y, z, w } = uSeason.value;
  self.value.set(x, y, z, w);
});
const hash1 = (v: F): F => sineNode(v.mul(127.1).add(311.7));
const pot = (k: F): V3 =>
  k
    .mod(7)
    .floor()
    .lessThan(0.5)
    .select(
      vec3(0.76, 0.08, 0.05),
      k
        .mod(7)
        .floor()
        .lessThan(1.5)
        .select(
          vec3(0.9, 0.47, 0.02),
          k
            .mod(7)
            .floor()
            .lessThan(2.5)
            .select(
              vec3(0.03, 0.34, 0.33),
              k
                .mod(7)
                .floor()
                .lessThan(3.5)
                .select(
                  vec3(0.07, 0.17, 0.5),
                  k
                    .mod(7)
                    .floor()
                    .lessThan(4.5)
                    .select(
                      vec3(0.72, 0.15, 0.32),
                      k
                        .mod(7)
                        .floor()
                        .lessThan(5.5)
                        .select(vec3(0.1, 0.36, 0.11), vec3(0.84, 0.76, 0.58)),
                    ),
                ),
            ),
        ),
    ) as unknown as V3;
const benchSurface = (): Surface =>
  new Surface("paintedbench", () => {
    const slat = varying(attribute<"float">("slat", "float")) as unknown as F,
      lucky = varying(attribute<"float">("luck", "float")) as unknown as F,
      p = positionGeometry as unknown as V3,
      im = referenceAttribute("instanceMatrix", "mat4") as unknown as { mul: (v: V4) => V4 },
      here = im.mul(vec4(0, 0, 0, 1)) as unknown as V4,
      spot = vec2(here.x, here.z.negate()) as unknown as V2,
      flat = vec2(
        p.x,
        slat
          .lessThan(3.5)
          .select(p.z.sub(float(0.2).sub(slat.mul(0.106))), p.y.sub(float(0.6).add(slat.sub(4).mul(0.125)))),
      ).add(vec2(lucky.mul(7), 0)) as unknown as V2,
      one = slat.add(0.5).floor() as unknown as F,
      seed = one.mul(3.7).add(spot.floor().dot(vec2(0.31, 0.17))) as unknown as F,
      hand = hash1(seed),
      first = one.add(hash1(spot.x.floor().add(3)).mul(7).floor()) as unknown as F,
      under = pot(first),
      overRaw = pot(first.add(2).add(hand.mul(3).floor())),
      qDot = vec2(flat.x.mod(0.14).sub(0.07), flat.y) as unknown as V2,
      dotMark = float(1).sub(smoothstep(0.021, 0.024, qDot.length())) as unknown as F,
      lineMark = float(1).sub(
        smoothstep(0.009, 0.012, flat.y.sub(flat.x.mul(34).sin().mul(0.022)).abs()),
      ) as unknown as F,
      qCircle = vec2(flat.x.mod(0.2).sub(0.1), flat.y) as unknown as V2,
      radius = qCircle.length() as unknown as F,
      angle = atan(qCircle.y, qCircle.x) as unknown as F,
      circleMark = float(1).sub(
        smoothstep(0, 0.003, radius.sub(0.022).sub(angle.mul(5).cos().mul(0.014))),
      ) as unknown as F,
      overCircle = mix(vec3(0.9, 0.55, 0.05), overRaw, smoothstep(0.01, 0.013, radius)) as unknown as V3,
      over = hand.greaterThan(0.55).and(hand.lessThan(0.8)).select(overCircle, overRaw) as unknown as V3,
      checkMark = step(0.5, flat.x.div(0.12).add(flat.y.mul(4)).fract()) as unknown as F,
      mark = hand
        .lessThan(0.3)
        .select(
          dotMark,
          hand.lessThan(0.55).select(lineMark, hand.lessThan(0.8).select(circleMark, checkMark)),
        ) as unknown as F,
      noise = (at: V2): F => mx_noise_float(at).mul(0.5).add(0.5) as unknown as F,
      worn = smoothstep(0.7, 0.86, noise(vec2(p.x, p.z).mul(vec2(6, 40)).add(seed))) as unknown as F,
      paint = mix(mix(under, over, mark), vec3(0.34, 0.22, 0.13), worn.mul(0.7)) as unknown as V3,
      snow = vec3(0.8, 0.85, 0.92).mul(float(0.93).add(noise(vec2(p.x, p.z).mul(9)).mul(0.09))) as unknown as V3,
      leg = vec3(0.23, 0.13, 0.07) as unknown as V3,
      pixel = slat.lessThan(-1.5).select(snow, slat.lessThan(-0.5).select(leg, paint)) as unknown as V3;
    return {
      look: "piece",
      pixel,
      rough: slat.lessThan(-1.5).select(float(0.82), float(0.62)),
      hole: step(0.6, dreamAt(spot)),
      shape: () => {
        const own = positionGeometry as unknown as V3,
          raw = attribute<"float">("slat", "float") as unknown as F,
          whiteNow = snowCover("bench", season.x),
          underSnow = own.z.lessThan(-0.2).select(float(0.9), float(0.468)),
          lifted = underSnow.add(own.y.sub(underSnow).mul(whiteNow)),
          y = raw.lessThan(-1.5).select(lifted, own.y).sub(whiteNow.mul(0.09)),
          at = raw
            .lessThan(-1.5)
            .and(whiteNow.lessThan(0.02))
            .select(vec3(0), vec3(own.x, y, own.z)) as unknown as V3;
        return { at, up: normalGeometry as unknown as V3 };
      },
    };
  });
export const benches = (scene: THREE.Scene) => {
  const seat = [0, 1, 2, 3].map((k) => box(LONG, 0.032, 0.092, 0, 0.45 - 0.006 * k, 0.2 - 0.106 * k, 0, k)),
    back = [0, 1, 2].map((k) => box(LONG, 0.1, 0.028, 0, 0.6 + 0.125 * k, -0.225 - 0.028 * k, -0.22, 4 + k));
  const legs = [-1, 1].flatMap((m) => [
      box(0.06, 0.43, 0.06, m * 0.7, 0.215, 0.17, 0, -1),
      box(0.06, 0.92, 0.055, m * 0.7, 0.45, -0.2, -0.14, -1),
      box(0.06, 0.06, 0.44, m * 0.7, 0.4, -0.01, 0, -1),
    ]),
    shape = mergeGeometries([
      ...seat,
      ...back,
      ...legs,
      heap(LONG - 0.03, 0.41, 0.468, 0.04, 0.105),
      heap(LONG - 0.02, 0.05, 0.9, -0.28, 0.05),
    ]),
    luck = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);
  shape.setAttribute("luck", luck);
  shape.computeBoundingBox();
  const stuff = benchSurface();
  const all = new THREE.InstancedMesh(shape, stuff, MOST),
    place = new THREE.Matrix4();
  Object.assign(all, {
    name: "painted benches",
    castShadow: true,
    receiveShadow: true,
    count: 0,
    visible: false,
  });
  scene.add(all);
  const show = (list: readonly (Bench & { z: number })[], on: boolean): void => {
    all.count = Math.min(MOST, list.length);
    all.visible = on && all.count > 0;
    for (let k = 0; k < all.count; k += 1) {
      const { x, y, z, face, luck: own } = list[k];
      all.setMatrixAt(k, place.makeRotationY(face + Math.PI / 2).setPosition(x, z, -y));
      luck.setX(k, own);
    }
    all.instanceMatrix.needsUpdate = luck.needsUpdate = true;
    all.boundingSphere = null;
  };
  return { show, top: shape.boundingBox?.max.y ?? 0 };
};
