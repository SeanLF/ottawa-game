import { moves } from "../draw/blocks/moves.ts";
import type { Node } from "three/webgpu";
import { attribute, mix, vec3 } from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { acted, bonesIn } from "../draw/blocks/pose.ts";
import { Surface } from "../draw/blocks/surface.ts";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, uni } from "../core/core";
import { sendRows } from "../draw/rows";

export type DogAct = "walk" | "run" | "stand" | "sniff" | "bite" | "jolt" | "fall";
export interface Move {
  act: DogAct;
  pace: number;
  phase: number;
  since?: number;
  back?: boolean;
  ill?: number;
}
type Still = "walk" | "run" | "stand" | "sniff";
interface Breed {
  id: string;
  bones: number;
  rows: number;
  acts: Record<DogAct, [first: number, count: number, fps: number, speed: number]>;
  tall: number;
  neck: Record<Still, [x: number, y: number, z: number]>;
}
const NEAR = 16,
  ROOM = 14;
const furry = (poses: THREE.Texture): Surface =>
  new Surface("dog", () => {
    const act = attribute<"vec4">("act", "vec4"),
      ink = attribute<"vec4">("color", "vec4"),
      coat = attribute<"vec4">("coat", "vec4"),
      own = mix(ink.rgb, coat.rgb, ink.a),
      ill = vec3(0.5, 0.56, 0.44).mul(own.dot(vec3(0.8)).add(0.25));
    return {
      look: "fur",
      tone: mix(own, ill, coat.a.mul(0.75)) as unknown as Node<"vec3">,
      shape: () => acted(bonesIn(poses), { first: act.x, count: act.y, frame: now.time.mul(act.z).add(act.w) }),
    };
  });
const read = async <T>(url: string, as: (r: Response) => Promise<T>): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return as(r);
};
export const dogs = async (scene: THREE.Scene) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    breeds = await read("/models/folk/dogs-2.json", (r) => r.json() as Promise<Breed[]>);
  const shape = async (id: string, level: string) => {
    const { scene: root } = await loader.loadAsync(`/models/folk/dog-2-${id}-${level}.glb`),
      out = new THREE.BufferGeometry();
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g: THREE.BufferGeometry = o.geometry,
        count = g.getAttribute("position").count;
      for (const [name, was, size] of [
        ["position", "position", 3],
        ["normal", "normal", 3],
        ["color", "color", 4],
        ["joints", "skinIndex", 4],
        ["shares", "skinWeight", 4],
      ] as const) {
        const a = g.getAttribute(was),
          data = new Float32Array(count * size);
        for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
        out.setAttribute(name, new THREE.BufferAttribute(data, size));
      }
      out.setIndex(g.getIndex()).applyMatrix4(o.matrixWorld);
    });
    return out;
  };
  const looks = await Promise.all(
    breeds.map(async ({ id, bones, rows }) => {
      const [raw, near, far] = await Promise.all([
          read(`/models/folk/dog-2-${id}.pose`, (r) => r.arrayBuffer()),
          shape(id, "near"),
          shape(id, "far"),
        ]),
        poses = new THREE.DataTexture(new Uint16Array(raw), bones * 3, rows, THREE.RGBAFormat, THREE.HalfFloatType);
      poses.needsUpdate = true;
      const fur = furry(poses),
        many = (g: THREE.BufferGeometry, m: THREE.Material) => {
          const mesh = new THREE.InstancedMesh(g.clone(), m, ROOM);
          for (const [name, size] of [
            ["act", 4],
            ["coat", 4],
          ] as const)
            mesh.geometry.setAttribute(
              name,
              new THREE.InstancedBufferAttribute(new Float32Array(ROOM * size), size).setUsage(THREE.DynamicDrawUsage),
            );
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          Object.assign(mesh, {
            frustumCulled: false,
            receiveShadow: true,
            visible: false,
            count: 0,
          });
          scene.add(moves(mesh));
          return mesh;
        };
      return { near: many(near, fur), far: many(far, fur) };
    }),
  );
  const all = looks.flatMap((l) => Object.values(l));
  return {
    breeds,
    begin: () => {
      for (const m of all) {
        m.count = 0;
        m.visible = false;
      }
    },
    put: (
      breed: number,
      at: THREE.Matrix4,
      { act, pace, phase, since, back = false, ill = 0 }: Move,
      { r, g, b }: THREE.Color,
    ) => {
      const e = at.elements,
        ex = e[12] - me.x,
        ey = -e[14] - me.y,
        far = Math.hypot(ex, ey),
        [first, count, fps, speed] = breeds[breed].acts[act],
        { near, far: away } = looks[breed];
      const age = since === undefined ? 0 : (uni.uT.value - since) * fps,
        beat: [number, number, number, number] =
          since === undefined
            ? [first, count, speed ? fps * Math.min(2.8, pace / speed) : fps, phase * count]
            : age >= count - 1
              ? [first + (back ? 0 : count - 1), 1, 0, 0]
              : back
                ? [first, count, -fps, count - 1 + since * fps]
                : [first, count, fps, -since * fps];
      if (far > 6 && ex * Math.cos(me.look) + ey * Math.sin(me.look) < 0.25 * far) return;
      {
        const m = far + me.lift < NEAR ? near : away;
        if (m.count < ROOM) {
          const { act: now, coat } = m.geometry.attributes;
          m.setMatrixAt(m.count, at);
          now.setXYZW(m.count, ...beat);
          coat.setXYZW(m.count, r, g, b, ill);
          m.count += 1;
          m.visible = true;
          sendRows(m.instanceMatrix, m.count);
          sendRows(now as THREE.BufferAttribute, m.count);
          sendRows(coat as THREE.BufferAttribute, m.count);
        }
      }
    },
  };
};
export type Dogs = Awaited<ReturnType<typeof dogs>>;
