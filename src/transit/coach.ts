import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sunWay, uni } from "../core/core";
import type { blinds } from "./blinds";
import { DOTS } from "./blinds";
import { colour, glowing, head, paint, rough, varyings } from "./coach.glsl";
import { type Passengers, passengers } from "../people/passengers";
import { POLE } from "../people/sitting";
import rules from "./rules.json" with { type: "json" };
import { CAB, poseOf, seatsOf, standsOf, taken } from "./seats";

export interface Section {
  id: string;
  front: number;
  rear: number;
  axles: number[];
  doors: number[];
  room: [ahead: number, behind: number];
}
export interface Look {
  roll: number;
  steer: number;
  door: number;
  bend: number;
  brake: number;
  sign: number;
  turn: number;
  seen: number;
  seed: number;
  load: number /** The seat he sits on himself. */;
  kept?: number /** He rides along in it, here or in another part of it. */;
  mine?: boolean;
}
type Blind = ReturnType<typeof blinds>;
export const leaf = { value: 0 };
const EXTRA = [
  ["own", 4],
  ["lamp", 4],
  ["self", 2],
] as const;
const dress = <M extends THREE.Material>(material: M, uniforms: Record<string, THREE.IUniform>, flat: boolean): M => {
  material.customProgramCacheKey = () => `coach${flat}`;
  material.onBeforeCompile = (s) => {
    Object.assign(
      s.uniforms,
      { uSeason: uni.uSeason, uNight: uni.uNight, uT: uni.uT, uSun: { value: sunWay }, uLeaf: leaf },
      uniforms,
    );
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${head}\n${varyings}\nuniform vec3 uSun;`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = moved(normal, 0.0);")
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = moved(position, 1.0); vAt = transformed; vEye = transpose(mat3(instanceMatrix)) * (cameraPosition - instanceMatrix[3].xyz); vSign = vec4(_part.y, _part.z, 0.0, _part.w); vLamp = lamp; vSelf = self;${flat ? "{ mat3 turn = mat3(instanceMatrix); vec3 low = transpose(turn) * uSun; float up = max(0.0, transformed.y); transformed.xz -= low.xz / max(low.y, 0.08) * up; transformed.y = 0.03; }" : ""}`,
      );
    if (flat) {
      s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
      return;
    }
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${varyings}\n${paint}`)
      .replace("#include <color_fragment>", colour)
      .replace("#include <roughnessmap_fragment>", rough)
      .replace("#include <emissivemap_fragment>", glowing);
  };
  return material;
};
const crews = new WeakMap<THREE.Scene, Promise<Passengers>>(),
  crew = (scene: THREE.Scene): Promise<Passengers> => {
    const made = crews.get(scene) ?? passengers(scene);
    crews.set(scene, made);
    return made;
  };
const shapeOf = async (loader: GLTFLoader, url: string): Promise<THREE.BufferGeometry> => {
  const { scene } = await loader.loadAsync(url),
    out = new THREE.BufferGeometry();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const from = o.geometry as THREE.BufferGeometry;
    for (const [name, size] of [
      ["position", 3],
      ["normal", 3],
      ["color", 4],
      ["_part", 4],
    ] as const) {
      const a = from.getAttribute(name),
        list = new Float32Array(a.count * size);
      for (let k = 0; k < a.count; k += 1) for (let q = 0; q < size; q += 1) list[k * size + q] = a.getComponent(k, q);
      out.setAttribute(name, new THREE.BufferAttribute(list, size));
    }
    out.setIndex(from.getIndex());
    const at = out.getAttribute("position"),
      up = out.getAttribute("normal"),
      turn = new THREE.Matrix3().getNormalMatrix(o.matrixWorld),
      v = new THREE.Vector3();
    for (let k = 0; k < at.count; k += 1) {
      v.fromBufferAttribute(at, k).applyMatrix4(o.matrixWorld);
      at.setXYZ(k, v.x, v.y, v.z);
      v.fromBufferAttribute(up, k).applyMatrix3(turn).normalize();
      up.setXYZ(k, v.x, v.y, v.z);
    }
  });
  return out;
};
export const coach = async (
  scene: THREE.Scene,
  section: Section,
  { map, cells }: Blind,
  [ahead, long]: [number, number],
  most: number,
) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    [near, far] = await Promise.all(
      ["near", "far"].map((t) => shapeOf(loader, `/models/rides/${section.id}-${t}.glb`)),
    );
  const uniforms = {
    uRoom: { value: new THREE.Vector2(...section.room) },
    uDoors: { value: new THREE.Vector2(section.doors[0], section.doors[1] ?? section.doors[0]) },
    uLong: { value: new THREE.Vector2(ahead, long) },
    uBlind: { value: map },
    uCells: { value: cells },
    uDots: { value: new THREE.Vector2(...DOTS) },
  };
  const body = dress(new THREE.MeshStandardMaterial({ vertexColors: true }), uniforms, false),
    dark = dress(
      new THREE.ShadowMaterial({
        color: 0x0b1420,
        opacity: 0.5,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        stencilWrite: true,
        stencilRef: 1,
        stencilFunc: THREE.NotEqualStencilFunc,
        stencilZPass: THREE.ReplaceStencilOp,
      }),
      uniforms,
      true,
    );
  const many = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const shape = g.clone(),
        mesh = new THREE.InstancedMesh(shape, m, most),
        [own, lamp, self] = EXTRA.map(([name, size]) => {
          const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(
            THREE.DynamicDrawUsage,
          );
          shape.setAttribute(name, a);
          return a;
        });
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      Object.assign(mesh, { frustumCulled: false, receiveShadow: true, count: 0, visible: false });
      scene.add(mesh);
      return { mesh, own, lamp, self };
    },
    meshes = { near: many(near, body), far: many(far, body), shade: many(far, dark) },
    all = Object.values(meshes);
  meshes.shade.mesh.renderOrder = 3;
  const nose = ahead < 5,
    seats = seatsOf(section, nose),
    stands = standsOf(section, [POLE.x, POLE.z]),
    spot = new THREE.Matrix4(),
    turn = new THREE.Matrix4();
  let folk: Passengers | null = null;
  crew(scene)
    .then((c) => {
      folk = c;
    })
    .catch((e) => {
      console.warn("no passengers", String(e));
    });
  const occupied = (l: Pick<Look, "seed" | "load" | "kept">) =>
    [...seats, ...stands].flatMap((s, k) =>
      k !== l.kept && taken(s, l.seed) < (k < seats.length ? l.load : (l.load - 0.3) * 1.6) ? [{ s, k }] : [],
    );
  const tripOf = (seed: number): number => Math.floor(seed * 65536) * 64 + (nose ? 0 : 1) * 4096;
  const board = (place: THREE.Matrix4, l: Look, far2: number): boolean => {
    if (!folk || far2 > rules.folk || l.seen < 0.99) return false;
    const trip = tripOf(l.seed),
      { put } = folk;
    if (nose)
      put(spot.multiplyMatrices(place, turn.makeTranslation(CAB.x, CAB.y, CAB.z)), "drive", trip, Boolean(l.mine));
    for (const { s, k } of occupied(l))
      put(
        spot.multiplyMatrices(place, turn.makeRotationY(s.yaw).setPosition(s.x, s.y, s.z)),
        poseOf(s, l.seed),
        trip + k + 1,
        Boolean(l.mine),
      );
    return true;
  };
  return {
    section,
    nose,
    passengers: (l: Pick<Look, "seed" | "load" | "kept">): string[] =>
      occupied(l).flatMap(({ s, k }) => folk?.name(poseOf(s, l.seed), tripOf(l.seed) + k + 1) ?? []),
    begin: () => {
      for (const { mesh } of all) mesh.count = 0;
      folk?.begin();
    },
    put: (place: THREE.Matrix4, l: Look, far2: number) => {
      const real = board(place, l, far2);
      for (const m of [
        far2 < rules.near ? meshes.near : meshes.far,
        far2 < rules.shade && uni.uNight.value < 0.8 && l.seen > 0.5 ? meshes.shade : null,
      ]) {
        if (!m || m.mesh.count >= most) continue;
        const { mesh, own, lamp, self } = m,
          k = mesh.count;
        mesh.setMatrixAt(k, place);
        own.setXYZW(k, l.roll, l.steer, l.door, l.bend);
        lamp.setXYZW(k, l.brake, l.sign, l.turn, l.seen);
        self.setXY(k, l.seed, real ? -1 : l.load);
        mesh.count += 1;
      }
    },
    end: () => {
      folk?.end();
      for (const { mesh, own, lamp, self } of all) {
        mesh.visible = mesh.count > 0;
        if (mesh.count)
          for (const a of [mesh.instanceMatrix, own, lamp, self]) {
            a.clearUpdateRanges();
            a.addUpdateRange(0, mesh.count * a.itemSize);
            a.needsUpdate = true;
          }
      }
    },
  };
};
export type Coach = Awaited<ReturnType<typeof coach>>;
