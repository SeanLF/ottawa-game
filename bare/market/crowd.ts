import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { texture, uv } from "three/tsl";
import * as THREE from "three/webgpu";
import { sheet } from "../../src/life/people/closet.ts";
import { plain } from "../../src/life/people/geometry-packing.ts";
import type { Kind } from "../../src/life/people/instanced-people.ts";
import { Stuff } from "../../src/place/rendering/light.ts";
import spots from "./people.json" with { type: "json" };
import { posed } from "./pose.ts";

type Spot = [id: string, act: string, share: number, x: number, y: number, way: number];
export const crowd = async (height: (x: number, y: number) => number): Promise<THREE.Mesh[]> => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    kinds = new Map(((await (await fetch("/models/folk/index.json")).json()) as Kind[]).map((k) => [k.id, k]));
  return Promise.all(
    (spots as Spot[]).map(async ([id, act, share, x, y, way]) => {
      const kind = kinds.get(id)!,
        [body, map, bones] = await Promise.all([
          loader.loadAsync(`/models/folk/${id}-near.glb`),
          sheet(id),
          fetch(`/models/folk/${id}.bones`).then((r) => r.arrayBuffer()),
        ]),
        from = plain(body as never),
        [first, count] = kind.acts[act],
        half = new Uint16Array(bones),
        wide = kind.bones * 12,
        row = (first + Math.floor(share * count)) * wide;
      const list = (name: string) => from.getAttribute(name).array as Float32Array,
        rig = {
          bones: Float32Array.from(half.subarray(row, row + wide), THREE.DataUtils.fromHalfFloat),
          joints: list("joints"),
          shares: list("shares"),
        },
        g = new THREE.BufferGeometry(),
        m = new Stuff({ side: THREE.DoubleSide, roughness: 0.82 }),
        seen = texture(map, uv());
      g.setAttribute("position", new THREE.BufferAttribute(posed(list("position"), rig, 1), 3))
        .setAttribute("normal", new THREE.BufferAttribute(posed(list("normal"), rig, 0), 3))
        .setAttribute("uv", new THREE.BufferAttribute(list("uv"), 2))
        .setIndex(from.getIndex() as never);
      m.name = "people";
      m.colorNode = seen.rgb.mul(0.85);
      m.opacityNode = seen.a;
      m.alphaTest = 0.45;
      const one = new THREE.Mesh(g, m);
      one.position.set(x, height(x, y) + 0.03, -y);
      one.rotation.y = way + Math.PI / 2;
      one.castShadow = one.receiveShadow = true;
      return one;
    }),
  );
};
