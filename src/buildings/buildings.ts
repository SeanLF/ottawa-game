import { identified } from "../contracts/material-looks.ts";
import * as THREE from "three";
import { facade } from "./facade.glsl.ts";
import type { Block } from "../city/block";
import { CELL, lift, mesh, patch, rise } from "../core/core";

export const wallMaterial = patch(
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
  identified("wall"),
  `${rise} varying vec4 vPaint;`,
  `${lift} float dye = max(-who.w - 1.0, 0.0); vPaint = vec4(pow(vec3(floor(dye / 65536.0), floor(mod(dye, 65536.0) / 256.0), mod(dye, 256.0)) / 255.0, vec3(2.2)), step(who.w, -0.5));`,
  `varying vec4 vHow; varying vec4 vWho; varying float vDream; varying vec2 vFoot; varying vec4 vPaint; ${facade}`,
  {
    color_fragment: `vec3 atW = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; vec2 groundW = vec2(atW.x, -atW.z); float oldW = oldAt(groundW), seed = vWho.x; vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, outV = normalize(vNormal), alongV = cross(upV, outV), eyeV = -normalize(vViewPosition), rayV = vec3(dot(eyeV, alongV), dot(eyeV, upV), dot(eyeV, outV)); if (uBroken > 0.5) { atP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; alongP = (vec4(alongV, 0.0) * viewMatrix).xyz; } float kinds1 = fract(vWho.y + 0.001) * 10.0, kind1 = floor(kinds1 + 0.5), home1 = kinds1 - kind1; Skin kA = today(vHow.xw, vHow.y, vHow.z, seed, kind1 + 0.15 * step(0.1, home1) + 0.2 * step(0.26, home1), rayV, oldW, groundW), kB = timber(vHow.xw, vHow.y, vHow.z, seed, rayV, oldW);
float edge = smoothstep(0.0, 0.25, vDream * 1.25 - noise2(vHow.xw * 0.6 + seed)); diffuseColor.rgb = mix(kA.col, kB.col, edge);`,
    roughnessmap_fragment: "roughnessFactor = mix(kA.rough, kB.rough, edge);",
    emissivemap_fragment:
      "totalEmissiveRadiance = mix(kA.glow, kB.glow, edge); totalEmissiveRadiance += frontLight(groundW);",
  },
);
export const wallDepth = patch(
  new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }),
  "wallDepth",
  rise,
  lift,
  "",
  {},
);
export interface Beside {
  photos: { value: THREE.Texture[] };
  have: { value: number[] };
}
export const roofOf = ({ i, j, air, haveAir }: Pick<Block, "i" | "j" | "air" | "haveAir">, { photos, have }: Beside) =>
  patch(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95 }),
    identified("roofAir2"),
    `${rise} varying vec2 vAt; varying vec2 vMid;`,
    `${lift} vAt = vec2(position.x, -position.z); vMid = mid;`,
    "varying vec4 vHow; varying vec4 vWho; varying float vDream; varying vec2 vAt; varying vec2 vMid; uniform sampler2D air; uniform float haveAir; uniform vec2 corner; uniform sampler2D beside[4]; uniform float haveBeside[4];",
    {
      color_fragment: `vec3 tar = vec3(0.24, 0.235, 0.23) * (0.8 + 0.35 * noise2(vAt * 0.5)); vec2 au = (vAt - corner) / 128.0, in1 = clamp(au, 0.002, 0.998), inE = clamp(au - vec2(1.0, 0.0), 0.002, 0.998), inN = clamp(au - vec2(0.0, 1.0), 0.002, 0.998), inW = clamp(au + vec2(1.0, 0.0), 0.002, 0.998), inS = clamp(au + vec2(0.0, 1.0), 0.002, 0.998); float side1 = floor(vHow.x + 0.5); vec4 lies1 = vec4(equal(vec4(side1), vec4(1.0, 2.0, 3.0, 4.0))) * vec4(haveBeside[0], haveBeside[1], haveBeside[2], haveBeside[3]); vec3 seen1 = texture2D(air, in1).rgb; seen1 = mix(seen1, texture2D(beside[0], inE).rgb, lies1.x); seen1 = mix(seen1, texture2D(beside[1], inN).rgb, lies1.y); seen1 = mix(seen1, texture2D(beside[2], inW).rgb, lies1.z); seen1 = mix(seen1, texture2D(beside[3], inS).rgb, lies1.w); vec3 photo1 = pow(seen1, vec3(0.85)) * 0.72, even1 = pow(textureLod(air, clamp((vMid - corner) / 128.0, 0.06, 0.94), 6.0).rgb, vec3(0.85)) * 0.72 * (0.84 + 0.3 * noise2(vAt * 0.5)); float whole = step(0.5, side1) * (1.0 - dot(lies1, vec4(1.0))); tar = mix(tar, mix(photo1, even1, whole), max(haveAir, dot(lies1, vec4(1.0))) * (1.0 - smoothstep(22.0, 40.0, vHow.w))); float g1 = fbm(vAt * 0.7 + vWho.x), g2 = noise2(vAt * 6.0);
vec3 meadow = mix(vec3(0.07, 0.14, 0.03), vec3(0.25, 0.33, 0.09), g1 * 0.7 + g2 * 0.4); meadow = mix(meadow, vec3(0.55, 0.36, 0.42), step(0.86, g2) * step(0.5, g1));
diffuseColor.rgb = mix(tar, meadow, smoothstep(0.2, 0.7, vDream));`,
      emissivemap_fragment: "totalEmissiveRadiance += frontLight(vAt);",
    },
    { air, haveAir, beside: photos, haveBeside: have, corner: { value: new THREE.Vector2(i * CELL, j * CELL) } },
  );

export const beam = patch(
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 }),
  identified("beam"),
  rise + "varying vec3 vP;",
  lift + "vP = position;",
  "varying vec4 vHow; varying vec4 vWho; varying float vDream; varying vec3 vP;",
  {
    color_fragment: `if (vWho.y > 1.5 && vDream < 0.02) discard; float gr = noise2(vHow.xw * vec2(0.9, 16.0) + vWho.x) * 0.7 + noise2(vHow.xw * vec2(3.0, 40.0)) * 0.3; vec3 deckd = mix(vec3(0.42, 0.40, 0.37), vec3(0.45, 0.28, 0.14) * (0.75 + 0.45 * gr), vDream); diffuseColor.rgb = deckd;`,
  },
);
export interface Shell {
  at: number[];
  how: number[];
  who: number[];
  mid: number[];
  normal: number[];
  index: number[];
}
interface House {
  x: number;
  y: number;
  base: number;
  ax: number;
  ay: number;
  long: number;
  deep: number;
  tall: number;
  seed: number;
  born: number;
}
export const shell = (): Shell => ({ at: [], how: [], who: [], mid: [], normal: [], index: [] });
export const quad = (g: Shell, p: number[][], how: number[][], who: number[], mid: number[], n: number[]) => {
  const o = g.at.length / 3;
  for (let k = 0; k < 4; k += 1) {
    g.at.push(...p[k]);
    g.how.push(...how[k]);
    g.who.push(...who);
    g.mid.push(...mid);
    g.normal.push(...n);
  }
  g.index.push(o, o + 1, o + 2, o, o + 2, o + 3);
};
export const house = (skin: Shell, { x, y, base, ax, ay, long, deep, tall, seed, born }: House) => {
  const who = [seed, 2, born, 0],
    mid = [x, y],
    at = (u: number, v: number) => [x + ax * u - ay * v, y + ay * u + ax * v],
    L = long / 2,
    D = deep / 2;
  for (const [u0, v0, u1, v1] of [
    [-L, -D, L, -D],
    [L, -D, L, D],
    [L, D, -L, D],
    [-L, D, -L, -D],
  ]) {
    const a = at(u0, v0),
      b = at(u1, v1),
      w = Math.hypot(u1 - u0, v1 - v0);
    quad(
      skin,
      [
        [a[0], base, -a[1]],
        [b[0], base, -b[1]],
        [b[0], base, -b[1]],
        [a[0], base, -a[1]],
      ],
      [
        [0, w, tall, 0],
        [w, w, tall, 0],
        [w, w, tall, tall],
        [0, w, tall, tall],
      ],
      who,
      mid,
      [(b[1] - a[1]) / w, 0, (b[0] - a[0]) / w],
    );
  }
};
export const finish = (group: THREE.Group, g: Shell, material: THREE.Material, depth: THREE.Material) => {
  if (!g.index.length) return;
  const m = mesh(
    g.at,
    g.index,
    { how: [g.how, 4], who: [g.who, 4], mid: [g.mid, 2], foot: [g.mid.map(() => 0), 2], normal: [g.normal, 3] },
    material,
    depth,
    true,
  );
  if (m.geometry.boundingSphere) m.geometry.boundingSphere.radius += 20;
  group.add(m);
};
export const bar = (g: Shell, a: number[], b: number[], w: number, t: number, who: number[], mid: number[]) => {
  const A = new THREE.Vector3().fromArray(a),
    B = new THREE.Vector3().fromArray(b),
    d = B.clone().sub(A),
    side = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(w / 2),
    up = new THREE.Vector3()
      .crossVectors(side, d)
      .normalize()
      .multiplyScalar((t / 2) * (new THREE.Vector3().crossVectors(side, d).y < 0 ? -1 : 1)),
    len = d.length();
  if (side.lengthSq() < 1e-6) {
    side.set(w / 2, 0, 0);
    up.set(0, 0, t / 2);
  }
  const c = (P: THREE.Vector3, s: number, u: number) => {
    const q = P.clone().addScaledVector(side, s).addScaledVector(up, u);
    return [q.x, q.y, q.z];
  };
  for (const [s0, u0, s1, u1] of [
    [-1, 1, 1, 1],
    [1, 1, 1, -1],
    [1, -1, -1, -1],
    [-1, -1, -1, 1],
  ]) {
    const n = side
      .clone()
      .normalize()
      .multiplyScalar(s0 + s1)
      .add(
        up
          .clone()
          .normalize()
          .multiplyScalar(u0 + u1),
      )
      .normalize();
    quad(
      g,
      [c(A, s0, u0), c(B, s0, u0), c(B, s1, u1), c(A, s1, u1)],
      [
        [0, len, 0, 0],
        [len, len, 0, 0],
        [len, len, 0, -0.3],
        [0, len, 0, -0.3],
      ],
      who,
      mid,
      n.toArray(),
    );
  }
};
