import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core/core";
import { steam } from "../furniture/steam";
import type { Cover } from "../furniture/covers";
import { oneDrawing } from "../draw/onecopy";
import { fire } from "../placed/fire";
import { facing } from "./ice";
import { placed, type Stop, wide } from "./lane";
import rules from "./life.json" with { type: "json" };

const { winter } = rules,
  [long, deep, high] = winter.hut,
  MANY = winter.count;
const painted = (g: THREE.BufferGeometry, code: number) => {
  const c = new THREE.Color(code),
    n = g.getAttribute("position").count;
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  g.deleteAttribute("uv");
  return g.index ? g.toNonIndexed() : g;
};
const cups = () =>
  mergeGeometries(
    [0, 1, 2, 3]
      .flatMap((k) => {
        const x = -0.9 + k * 0.16,
          y = (k % 2) * 0.09;
        return [
          painted(new THREE.CylinderGeometry(0.045, 0.034, 0.11, 10).translate(x, 0.055, y), 0xe9e4d8),
          painted(new THREE.CylinderGeometry(0.039, 0.039, 0.006, 10).translate(x, 0.108, y), 0x3a1d0e),
        ];
      })
      .concat([
        painted(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 14).translate(0.85, 0.12, 0), 0x9c2f22),
        painted(
          new THREE.SphereGeometry(0.11, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0.85, 0.24, 0),
          0x9c2f22,
        ),
        painted(new THREE.CylinderGeometry(0.02, 0.03, 0.18, 8).rotateZ(-0.8).translate(1.01, 0.16, 0), 0x9c2f22),
      ]),
  );
const dough = () =>
  mergeGeometries(
    [0, 1, 2, 3, 4].flatMap((k) => {
      const x = -1.1 + k * 0.42,
        y = ((k % 2) - 0.5) * 0.06;
      return [
        painted(new THREE.CylinderGeometry(0.17, 0.14, 0.015, 16).translate(x, 0.008, y), 0xe9e4d8),
        painted(
          new THREE.SphereGeometry(0.14, 12, 8)
            .scale(1.12, 0.22, 0.72)
            .rotateY(k * 0.7)
            .translate(x, 0.045, y),
          0xb87330,
        ),
      ];
    }),
  );
const board = (words: string) => {
  const paint = (ground: string) => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 112;
    const g = c.getContext("2d") as CanvasRenderingContext2D;
    g.fillStyle = ground;
    g.fillRect(0, 0, 512, 112);
    g.fillStyle = "#f3ead6";
    g.font = "600 62px -apple-system, system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(words, 256, 60);
    const t = oneDrawing(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return new THREE.MeshStandardMaterial({
    map: paint("#24382f"),
    emissiveMap: paint("#0c120f"),
    emissive: 0xffc98a,
    emissiveIntensity: 0,
    roughness: 0.7,
  });
};
const cloth = () =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uT: uni.uT, uNight: uni.uNight, uSeason: uni.uSeason },
    vertexShader: `uniform float uT; varying vec2 vUv; varying float vFold; void main() { vUv = uv; vec3 p = position; float t = uT * 4.2 + instanceMatrix[3].x; vFold = cos(uv.x * 7.0 - t); p.z += uv.x * 0.13 * sin(uv.x * 7.0 - t); p.y -= uv.x * uv.x * 0.10; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uNight; uniform vec4 uSeason; varying vec2 vUv; varying float vFold; void main() { vec3 c = uSeason.x > ${rules.skating - 0.001} ? vec3(0.05, 0.36, 0.13) : vec3(0.55, 0.05, 0.04); gl_FragColor = vec4(c * (0.85 + 0.22 * vFold * vUv.x) * mix(1.0, 0.16, uNight), 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
const glow = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uNight: uni.uNight },
    vertexShader:
      "varying vec2 p; void main() { p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uNight; varying vec2 p; void main() { float a = max(0.0, 1.0 - dot(p, p)); gl_FragColor = vec4(vec3(1.0, 0.60, 0.28) * a * a * 0.42 * uNight, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
export const comfort = (scene: THREE.Scene) => {
  const many = <M extends THREE.Material>(g: THREE.BufferGeometry, m: M, count = MANY) => {
    const all = new THREE.InstancedMesh(g, m, count);
    all.count = 0;
    all.frustumCulled = false;
    scene.add(all);
    return all;
  };
  const trays = [cups(), dough()].map((g) =>
      many(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })),
    ),
    signs = winter.kinds.map(({ sign }) => many(new THREE.PlaneGeometry(1, 1), board(sign), MANY * 3)),
    flags = many(new THREE.PlaneGeometry(1, 1, 14, 5).translate(0.5, -0.5, 0), cloth()),
    pools = many(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glow());
  const fires = Array.from({ length: winter.fires }, () => {
      const f = fire();
      f.all.visible = false;
      scene.add(f.all);
      return f;
    }),
    mist = steam(scene, (x, y) => heights.get(`${x} ${y}`) ?? null),
    heights = new Map<string, number>(),
    rows: Cover[] = [];
  const at = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    spot = new THREE.Vector3(),
    size = new THREE.Vector3();
  const set = (m: THREE.InstancedMesh, [x, y, z]: number[], face: number, wide = 1, tall = 1, thick = 1) => {
    if (m.count >= m.instanceMatrix.count) return;
    m.setMatrixAt(
      m.count,
      at.compose(spot.set(x, z, -y), turn.setFromAxisAngle(up, face), size.set(wide, tall, thick)),
    );
    m.count += 1;
    m.instanceMatrix.needsUpdate = true;
  };
  const all = [...trays, ...signs, flags, pools];
  return {
    refill: (near: Stop[]) => {
      for (const m of all) m.count = 0;
      rows.length = 0;
      heights.clear();
      let lit = 0;
      for (const n of near) {
        const p = placed(n),
          way = Math.atan2(n.uy, n.ux);
        if (p.stairs)
          set(
            flags,
            facing(n, p.side, 0.5).put(winter.flag.along, 0, winter.flag.high - 0.05),
            way,
            winter.flag.size[0],
            winter.flag.size[1],
          );
        if (!wide(n)) continue;
        if (p.hut >= 0) {
          const { put } = facing(n, p.side, winter.huts.back),
            out = way + (p.side > 0 ? 0 : Math.PI),
            sign = signs[p.hut],
            { tray } = winter.kinds[p.hut],
            [x, y, z] = put(tray ? 0.2 : 0.85, -deep / 2, 1.2);
          if (tray >= 0) set(trays[tray], put(0, -deep / 2 - 0.16, 1.08), out);
          set(sign, put(0, -deep / 2 - 0.13, high + 0.2), out, 2.9, 0.63);
          for (const s of [-1, 1]) set(sign, put(s * (long / 2 + 0.07), 0, 1.75), way + (s * Math.PI) / 2, 1.9, 0.42);
          set(pools, put(0, -deep / 2 - 1.6, 0.05), way, 11, 1, 8);
          if (tray >= 0) {
            heights.set(`${x} ${y}`, z);
            rows.push([x, y, 0, 0, rows.length * 9]);
          }
        }
        if (p.fire && lit < fires.length) {
          const [x, y, z] = facing(n, p.side, winter.fire.back).put(0, 0, 0.3),
            f = fires[lit];
          f.all.position.set(x, z, -y);
          lit += 1;
        }
      }
      fires.forEach((f, k) => {
        f.all.userData.lit = k < lit;
      });
    },
    tend: (open: boolean, frost: boolean) => {
      const night = uni.uNight.value;
      for (const m of [...trays, ...signs]) m.visible = open;
      for (const m of signs) (m.material as THREE.MeshStandardMaterial).emissiveIntensity = night * 0.9;
      flags.visible = frost;
      pools.visible = open && night > 0.03;
      for (const f of fires) {
        f.all.visible = open && f.all.userData.lit === true;
        if (f.all.visible) f.tend();
      }
      mist(open ? rows : []);
    },
  };
};
