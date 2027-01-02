import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cos, float, mix, positionGeometry, referenceAttribute, sin, uv, varying, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { now } from "../../../base/drawing/blocks/now.ts";
import { skatingFlag } from "../../../base/drawing/blocks/weather.ts";
import { oneDrawing } from "../../../base/drawing/onecopy.ts";
import type { Cover } from "../../street/furniture/covers.ts";
import { steam } from "../../street/furniture/steam.ts";
import { fire } from "../../street/props/fire.ts";
import { facing } from "./ice.ts";
import { placed, type Stop, wide } from "./lane.ts";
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
const cloth = () => {
  const im = referenceAttribute("instanceMatrix", "mat4") as unknown as {
      mul: (v: Node<"vec4">) => Node<"vec4">;
    },
    turn = uv()
      .x.mul(7)
      .sub(now.time.mul(4.2).add(im.mul(vec4(0, 0, 0, 1)).x)),
    p = vec3(
      positionGeometry.x,
      positionGeometry.y.sub(uv().x.pow(2).mul(0.1)),
      positionGeometry.z.add(uv().x.mul(0.13).mul(sin(turn))),
    ),
    tone = skatingFlag().select(vec3(0.05, 0.36, 0.13), vec3(0.55, 0.05, 0.04)),
    material = new THREE.MeshBasicNodeMaterial();
  Object.assign(material, {
    side: THREE.DoubleSide,
    fog: false,
    positionNode: im.mul(vec4(p, 1)).xyz,
    colorNode: tone
      .mul(float(0.85).add(varying(cos(turn)).mul(0.22).mul(varying(uv().x))))
      .mul(mix(float(1), float(0.16), now.night)),
  });
  return material;
};
export const comfort = (scene: THREE.Scene) => {
  const many = <M extends THREE.Material>(g: THREE.BufferGeometry, m: M, count = MANY) => {
    const all = new THREE.InstancedMesh(g, m, count);
    all.count = 0;
    all.visible = false;
    scene.add(all);
    return all;
  };
  const trays = [cups(), dough()].map((g) =>
      many(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })),
    ),
    signs = winter.kinds.map(({ sign }) => many(new THREE.PlaneGeometry(1, 1), board(sign), MANY * 3)),
    flags = many(new THREE.PlaneGeometry(1, 1, 14, 5).translate(0.5, -0.5, 0), cloth()),
    lamps = Array.from({ length: winter.lamps }, () => new THREE.PointLight(0xffb066, 0, 9, 2));
  flags.frustumCulled = false;
  for (const lamp of lamps) scene.add(lamp);
  const fires = Array.from({ length: winter.fires }, () => {
      const f = fire({ foot: winter.fire.foot });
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
  const all = [...trays, ...signs, flags];
  let hung = 0;
  return {
    refill: (near: Stop[]) => {
      for (const m of all) m.count = 0;
      rows.length = 0;
      heights.clear();
      let lit = 0;
      hung = 0;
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
          if (hung < lamps.length) {
            const [u, v, w] = put(0, -deep / 2 - 0.45, 1.85);
            lamps[hung].position.set(u, w, -v);
            hung += 1;
          }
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
      for (const m of [...trays, ...signs]) if (m.count) m.computeBoundingSphere();
      fires.forEach((f, k) => {
        f.all.userData.lit = k < lit;
      });
    },
    tend: (open: boolean, frost: boolean) => {
      const night = now.night.value;
      for (const m of [...trays, ...signs]) m.visible = open && m.count > 0;
      for (const m of signs) (m.material as THREE.MeshStandardMaterial).emissiveIntensity = night * 0.9;
      flags.visible = frost && flags.count > 0;
      lamps.forEach((lamp, k) => {
        lamp.visible = open && night > 0.03 && k < hung;
        lamp.intensity = night * 14;
      });
      for (const f of fires) {
        f.all.visible = open && f.all.userData.lit === true;
        if (f.all.visible) f.tend();
      }
      mist(open ? rows : []);
    },
  };
};
