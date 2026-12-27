import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patch } from "../../core/core";
import { HILL, type Hill } from "./hill.ts";

const LAMPS = [-2.7, 4, 11, 18, 25].flatMap((u): [number, number][] => [
    [u, HILL.sides[1] - 0.25],
    [u, u < 0 ? HILL.sides[0] + 0.25 : HILL.steps.out + 0.3],
  ]),
  REACH = 5.5,
  POST = 1.75,
  OAK = [0.3, 0.19, 0.1],
  LARCH = [0.44, 0.29, 0.16],
  WARM = [1.0, 0.7, 0.38],
  GATE = 2.7;
const between = (a: number, b: number, by: number): number[] => {
  const n = Math.max(1, Math.round((b - a) / by));
  return Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);
};
/** The snow in one piece. `lane` tells the shader what is ice (1), trodden snow (0.5) or snow (0) and where across and along it lies, `lamp` how much of the lanterns' light falls there. */
export const snow = (hill: Hill): THREE.BufferGeometry => {
  const {
      sides: [right, left],
      back,
      end,
      edge,
      lanes,
      half,
      steps,
    } = HILL,
    us = [
      back - edge,
      ...between(back, back + 0.7, 0.35),
      ...between(back + 1.1, -0.4, 0.8),
      ...between(0, 2, 0.4),
      ...between(2.6, end, 0.6),
      end + edge,
    ];
  const vs = [
    ...new Set(
      [
        right - edge,
        right,
        right + 0.33,
        right + 0.37,
        ...between(steps.mid - steps.half + 0.05, steps.mid + steps.half - 0.05, 0.5),
        steps.out,
        steps.out + 0.3,
        steps.out + 0.6,
        ...lanes.flatMap((m) => [-half, -1.16, -1.02, -0.88, -0.5, 0, 0.5, 0.88, 1.02, 1.16, half].map((d) => m + d)),
        left - 0.6,
        left - 0.3,
        left,
        left + edge,
      ].map((v) => Math.round(v * 1000) / 1000),
    ),
  ].sort((a, b) => a - b);
  const at: number[] = [],
    up: number[] = [],
    lane: number[] = [],
    lamp: number[] = [],
    index: number[] = [],
    z = (u: number, v: number): number => {
      const [x, y] = hill.out(
        Math.max(back - edge, Math.min(end + edge, u)),
        Math.max(right - edge, Math.min(left + edge, v)),
      );
      return hill.top(x, y) ?? hill.peak - HILL.high;
    },
    E = 0.06,
    normal = new THREE.Vector3();
  us.forEach((u, a) =>
    vs.forEach((v, b) => {
      const [x, y] = hill.out(u, v),
        h = z(u, v),
        c = Math.cos(Math.atan2(hill.out(1, 0)[1] - hill.out(0, 0)[1], hill.out(1, 0)[0] - hill.out(0, 0)[0])),
        s = hill.out(1, 0)[1] - hill.out(0, 0)[1],
        du = (z(u + E, v) - z(u - E, v)) / (2 * E),
        dv = (z(u, v + E) - z(u, v - E)) / (2 * E);
      at.push(x, h, -y);
      normal
        .set(-(du * c - dv * s), 1, du * s + dv * c)
        .normalize()
        .toArray(up, up.length);
      const mid = lanes.reduce((best, m) => (Math.abs(v - m) < Math.abs(v - best) ? m : best), lanes[0] as number),
        iced = u > 0 && u < end - 2 && Math.abs(v - mid) < 0.95,
        trod = (u <= 0 && u > back + 0.6) || (Math.abs(v - steps.mid) < steps.half && u > 0) || u > 29;
      lane.push(iced ? 1 : trod ? 0.5 : 0, u, v);
      lamp.push(
        LAMPS.reduce((sum, [p, q]) => {
          const [lx, ly] = hill.out(p, q),
            d = Math.hypot(lx - x, ly - y, (hill.top(lx, ly) ?? h) + POST - h);
          return sum + Math.max(0, 1 - d / REACH) ** 2;
        }, 0),
      );
      if (a + 1 < us.length && b + 1 < vs.length) {
        const k = a * vs.length + b;
        index.push(k, k + vs.length, k + 1, k + 1, k + vs.length, k + vs.length + 1);
      }
    }),
  );
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(up, 3))
    .setAttribute("lane", new THREE.Float32BufferAttribute(lane, 3))
    .setAttribute("lamp", new THREE.Float32BufferAttribute(lamp, 1))
    .setIndex(index);
};
export const snowy = () =>
  patch(
    new THREE.MeshStandardMaterial({ roughness: 0.85 }),
    "snow hill",
    "attribute vec3 lane; attribute float lamp; varying vec3 vLaneS; varying float vLampS;",
    "vLaneS = lane; vLampS = lamp;",
    "varying vec3 vLaneS; varying float vLampS;",
    {
      color_fragment: `ploughed = 1.0; float iceS = smoothstep(0.72, 0.92, vLaneS.x), trodS = smoothstep(0.2, 0.45, vLaneS.x) * (1.0 - iceS), nearS = 1.0 - smoothstep(0.01, 0.06, fwidth(vLaneS.z));
float lumpS1 = noise2(vLaneS.yz * 1.7) * 0.6 + noise2(vLaneS.yz * 6.3) * 0.4, runS = noise2(vec2(vLaneS.y * 0.35, vLaneS.z * 13.0)) * 0.6 + noise2(vec2(vLaneS.y * 1.1, vLaneS.z * 37.0)) * 0.4 * nearS;
vec3 snowS = vec3(0.78, 0.83, 0.90) * (0.92 + 0.11 * lumpS1), trodC = vec3(0.70, 0.74, 0.80) * (0.86 + 0.2 * noise2(vLaneS.yz * 4.7)), iceC = mix(vec3(0.42, 0.58, 0.69), vec3(0.72, 0.81, 0.87), runS); diffuseColor.rgb = mix(mix(snowS, trodC, trodS), iceC, iceS);`,
      roughnessmap_fragment: "roughnessFactor = mix(0.85, 0.16 + 0.22 * runS, iceS);",
      emissivemap_fragment:
        "totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.70, 0.40) * vLampS * uNight * 0.75;",
    },
  );
/** Posts with lanterns, the gate over the start, and the boards of the steps: all in one draw. */
export const timber = (hill: Hill): THREE.BufferGeometry => {
  const parts: THREE.BufferGeometry[] = [],
    turn = -Math.atan2(hill.out(1, 0)[1] - hill.out(0, 0)[1], hill.out(1, 0)[0] - hill.out(0, 0)[0]);
  const put = (g: THREE.BufferGeometry, u: number, v: number, z: number, colour: readonly number[], glow = 0): void => {
      const [x, y] = hill.out(u, v),
        n = g.attributes.position.count;
      g.deleteAttribute("uv");
      parts.push(
        g
          .rotateY(-turn)
          .translate(x, z, -y)
          .setAttribute(
            "tint",
            new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [...colour, glow]).flat(), 4),
          ),
      );
    },
    z = (u: number, v: number): number => hill.top(...hill.out(u, v)) ?? hill.peak;
  const lantern = (u: number, v: number, foot: number): void => {
    put(new THREE.BoxGeometry(0.2, 0.26, 0.2), u, v, foot + 0.13, WARM, 1);
    put(new THREE.CylinderGeometry(0.03, 0.2, 0.12, 4, 1).rotateY(Math.PI / 4), u, v, foot + 0.32, OAK);
  };
  for (const [u, v] of LAMPS) {
    const low = z(u, v) - 0.4;
    put(new THREE.BoxGeometry(0.11, POST + 0.4, 0.11), u, v, low + (POST + 0.4) / 2, OAK);
    lantern(u, v, low + POST + 0.4);
  }
  const [right, left] = [HILL.steps.out + 0.25, HILL.sides[1] - 0.25],
    wide = left - right,
    mid = (left + right) / 2;
  for (const v of [right, left])
    put(new THREE.BoxGeometry(0.18, GATE + 0.6, 0.18), -0.3, v, hill.peak + GATE / 2 - 0.3, LARCH);
  put(new THREE.BoxGeometry(0.16, 0.24, wide + 0.9), -0.3, mid, hill.peak + GATE + 0.1, LARCH);
  for (const v of HILL.lanes) {
    put(new THREE.BoxGeometry(0.02, 0.25, 0.02), -0.3, v, hill.peak + GATE - 0.12, OAK);
    lantern(-0.3, v, hill.peak + GATE - 0.55);
  }
  const { mid: step, half, steep } = HILL.steps,
    foot = Array.from({ length: 40 }, (_, k) => 0.2 + k * 0.4).filter(
      (u) => hill.peak - steep * u > (hill.top(...hill.out(14, step)) ?? 0) + 0.1,
    );
  for (const u of foot)
    put(
      new THREE.BoxGeometry(0.34, 0.07, half * 1.7),
      u,
      step,
      hill.peak - steep * u - 0.005,
      LARCH.map((c) => c * (0.85 + 0.3 * ((u * 7.3) % 1))),
    );
  return mergeGeometries(parts);
};
export const wooden = () =>
  patch(
    new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    "slide timber",
    "attribute vec4 tint; varying vec4 vTintS;",
    "vTintS = tint;",
    "varying vec4 vTintS;",
    {
      color_fragment:
        "ploughed = vTintS.a > 0.5 ? 1.0 : 0.4; diffuseColor.rgb = vTintS.rgb * (vTintS.a > 0.5 ? 0.8 : 1.0);",
      emissivemap_fragment: "totalEmissiveRadiance += vTintS.rgb * vTintS.a * (0.12 + 2.3 * uNight);",
    },
  );
/** The sheet of plastic that everybody slides on: half a metre wide and curled up in front. */
export const sheet = (): THREE.BufferGeometry => {
  const g = new THREE.PlaneGeometry(0.5, 1.15, 4, 12).rotateX(-Math.PI / 2),
    { position: p } = g.attributes;
  for (let k = 0; k < p.count; k += 1) {
    const z = -p.getZ(k),
      x = p.getX(k),
      a = Math.max(0, z - 0.3);
    p.setXYZ(k, x, 0.012 + a * a * 2.6 + x * x * 0.35, z * (1 - 0.25 * a) + 0.2);
  }
  g.computeVertexNormals();
  return g;
};
export const SHEETS = [0xc62828, 0x1f5fbf, 0xe0a010, 0x2e8b57, 0xd8582a, 0x6a3fa0];
