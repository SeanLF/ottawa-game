import * as THREE from "three";
import { int, texture, vec4 } from "three/tsl";
import { MeshStandardNodeMaterial, type Node } from "three/webgpu";
import { sheetOf } from "../../base/asset-loading/compressed-textures.ts";
import { unpack } from "../../base/asset-loading/ktx2-loader.ts";
import { sendRows } from "../../base/drawing/buffer-updates.ts";
import { free } from "../../base/drawing/free-after-upload.ts";
import { pixels } from "../../base/drawing/pixels.ts";
import { moves } from "../../base/drawing/shader-nodes/moving-objects.ts";
import { spare, tablet } from "../../base/quality/settings.ts";
import { place, placed } from "../../place/rendering/vertex-animation.ts";
import table from "./animal-finds.json" with { type: "json" };
import { bodies, FOUND, PELTS, peltOf } from "./animal-finds.ts";
import { type Held, poseOf } from "./animal-poses.ts";
import { lit, moved } from "./animal-shader.ts";
import {
  FAR,
  type Grain,
  type Kind,
  LOFTED,
  type Lofted,
  loft,
  NEAR,
  OWN,
  ownOf,
  ROWS,
  shapes,
} from "./animal-shapes.ts";
import list from "./coat-painting.json" with { type: "json" };

export type Coat = keyof typeof list | keyof typeof table;
const COATS: string[] = Object.keys(list);
const STILL = [0, 0, 0] as const,
  FIRST = Object.fromEntries(
    LOFTED.map((kind) => [kind, COATS.findIndex((coat) => (list as Record<string, string>)[coat] === kind)]),
  ) as Record<Kind, number>;
const PICTURE = "/wild/coats-5.webp",
  SIZE = 512,
  ROOM = { near: 60, far: 300 },
  HERD = { near: 12, far: 60 },
  CLOSE = 20,
  BEHIND = 25,
  NAMES = ["at", "neck", "gait", "wing", "who"] as const;
export interface Shown extends Omit<Held, "tail"> {
  kind: Kind;
  coat?: Coat;
  tail?: Held["tail"];
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
  tint: number;
  phase: number;
  stride: number;
  flap: number;
  beat: number;
  roll: number;
  lean?: number;
  aloft: boolean;
}

type Net = THREE.InstancedBufferGeometry;

export const fauna = async (scene: THREE.Scene | THREE.Group) => {
  const layers = async (file: string, size: number, many: number): Promise<THREE.Texture> => {
    const small = sheetOf(file),
      look = { colorSpace: THREE.SRGBColorSpace, anisotropy: spare ? tablet.anisotropy : 4 };
    if (small) return unpack(small, look, tablet.wildCoatScale === 0.5);
    const { data } = await pixels(file, { size: 0, flip: false, red: false });
    const step = spare ? Math.max(1, Math.round(1 / tablet.wildCoatScale)) : 1,
      side = size / step;
    const raw =
      step === 1
        ? new Uint8Array(data.buffer, data.byteOffset, side * side * 4 * many)
        : (() => {
            const out = new Uint8Array(side * side * 4 * many);
            for (let z = 0; z < many; z += 1)
              for (let y = 0; y < side; y += 1)
                for (let x = 0; x < side; x += 1) {
                  const o = (z * side * side + y * side + x) * 4;
                  for (let c = 0; c < 4; c += 1) {
                    let sum = 0;
                    for (let dy = 0; dy < step; dy += 1)
                      for (let dx = 0; dx < step; dx += 1)
                        sum += data[((z * size + y * step + dy) * size + x * step + dx) * 4 + c];
                    out[o + c] = sum / (step * step);
                  }
                }
            free(data);
            return out;
          })();
    const all = new THREE.DataArrayTexture(raw, side, side, many);
    Object.assign(all, {
      ...look,
      magFilter: THREE.LinearFilter,
      minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true,
      needsUpdate: true,
    });
    all.onUpdate = () => {
      (all.image as { data: unknown }).data = null;
      all.onUpdate = null;
    };
    return all;
  };
  const coats = await layers(PICTURE, SIZE, COATS.length);
  const make = (
    kinds: readonly Kind[],
    lofts: readonly Lofted[],
    coats: THREE.Texture,
    coatOf: (o: Shown) => number,
    room: number,
    name: string,
  ): THREE.Mesh<Net> & { shapes: THREE.Texture; put: (one: Shown) => void; done: () => void } => {
    const cells = lofts[0].count,
      wide = cells + OWN,
      data = new Float32Array(wide * ROWS * kinds.length * 4);
    lofts.forEach((l, k) => {
      for (let v = 0; v < cells; v += 1)
        for (let r = 0; r < ROWS; r += 1)
          data.set(l.cells.subarray((v * ROWS + r) * 4, (v * ROWS + r + 1) * 4), ((k * ROWS + r) * wide + v) * 4);
      const own = ownOf(kinds[k]);
      for (let r = 0; r * 4 < own.length; r += 1)
        data.set(own.slice(r * 4, r * 4 + 4), ((k * ROWS + (r % ROWS)) * wide + cells + Math.floor(r / ROWS)) * 4);
    });
    const forms = new THREE.DataTexture(data, wide, ROWS * kinds.length, THREE.RGBAFormat, THREE.FloatType),
      net = new THREE.InstancedBufferGeometry(),
      rows = NAMES.map((n) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
        net.setAttribute(n, a);
        return a;
      });
    forms.needsUpdate = true;
    net.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array(cells * 3).map((_, k) => (k % 3 ? 0 : k / 3)),
        3,
      ),
    );
    net.setIndex(lofts[0].index);
    net.instanceCount = 0;
    const { coat, tint, shape } = moved(forms, cells),
      material = new MeshStandardNodeMaterial({ roughness: 0.82, metalness: 0 }),
      ink = texture(coats, coat.xy).depth(int(coat.z)).rgb.mul(tint) as unknown as Node<"vec3">;
    place(material, placed(shape));
    material.colorNode = vec4(ink, 1);
    material.emissiveNode = lit(ink);
    const mesh = new THREE.Mesh(net, material);
    mesh.name = `wild ${name}`;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.raycast = () => {};
    mesh.receiveShadow = true;
    scene.add(moves(mesh));
    const [at, neck, gait, wing, who] = rows;
    let n = 0;
    return Object.assign(mesh, {
      shapes: forms,
      put: (o: Shown): void => {
        if (n >= room) return;
        at.setXYZW(n, o.x, o.z, -o.y, o.face);
        neck.setXYZW(n, o.turns[0], o.turns[1], o.turns[2], o.yaw);
        gait.setXYZW(n, o.phase, o.stride, o.sit, o.pitch);
        if (shapes[o.kind].wing) wing.setXYZW(n, o.open, o.flap, o.beat, o.roll);
        else {
          const [a, b, c] = o.tail ?? STILL;
          wing.setXYZW(n, a, b, c, o.lean ?? 0);
        }
        who.setXYZW(n, kinds.indexOf(o.kind), coatOf(o), o.size, o.tint);
        n += 1;
      },
      done: (): void => {
        net.instanceCount = n;
        mesh.visible = n > 0;
        if (n) for (const a of rows) sendRows(a, n);
        n = 0;
      },
    });
  };
  const own = (o: Shown): number => (o.coat ? COATS.indexOf(o.coat) : FIRST[o.kind]),
    nets = (g: Grain): Lofted[] =>
      LOFTED.map((kind) => {
        const { turns, tail } = poseOf(kind, "stand");
        return loft(kind, g, turns, tail);
      }),
    small = nets(FAR);
  type Set3 = Record<"near" | "far", ReturnType<typeof make>>;
  const lofted: Set3 = {
    near: make(LOFTED, nets(NEAR), coats, own, ROOM.near, "near"),
    far: make(LOFTED, small, coats, own, ROOM.far, "far"),
  };
  const herds = new Map<Kind, Set3>(),
    sets = (): Set3[] => [lofted, ...herds.values()],
    meshes = () => sets().flatMap(({ near, far }) => [near, far]),
    setOf = (kind: Kind): Set3 | undefined => (FOUND.includes(kind) ? herds.get(kind) : lofted);
  let pelts: THREE.Texture | null = null,
    over = false;
  void Promise.all([bodies(), layers(PELTS.file, PELTS.size, PELTS.many)])
    .then(([all, skins]) => {
      if (over) {
        skins.dispose();
        return;
      }
      pelts = skins;
      FOUND.forEach((kind, k) => {
        const [close, away] = all[k],
          pelt = (): number => peltOf(kind);
        herds.set(kind, {
          near: make([kind], [close], skins, pelt, HERD.near, `near ${kind}`),
          far: make([kind], [away], skins, pelt, HERD.far, `far ${kind}`),
        });
      });
    })
    .catch((e: unknown) => {
      console.warn("the large animals did not load", String(e));
    });
  const eye = new THREE.Vector3(),
    ahead = new THREE.Vector3();
  return {
    from: (camera: THREE.Camera): void => {
      eye.copy(camera.position);
      camera.getWorldDirection(ahead);
    },
    put: (o: Shown): void => {
      const dx = o.x - eye.x,
        dy = o.z - eye.y,
        dz = -o.y - eye.z,
        off = Math.hypot(dx, dy, dz);
      if (off > BEHIND && dx * ahead.x + dy * ahead.y + dz * ahead.z < 0) return;
      const set = setOf(o.kind);
      if (!set) return;
      if (off < CLOSE) set.near.put(o);
      else set.far.put(o);
    },
    one: (o: Shown): void => {
      const set = setOf(o.kind);
      if (!set) return;
      set.near.put(o);
      set.near.done();
    },
    end: (): void => {
      over = true;
      for (const m of meshes()) {
        m.removeFromParent();
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
        m.shapes.dispose();
      }
      coats.dispose();
      pelts?.dispose();
    },
    show: (): void => {
      for (const m of meshes()) m.done();
    },
    costs: () =>
      meshes().map((m) => ({
        name: m.name,
        many: m.visible ? m.geometry.instanceCount : 0,
        each: (m.geometry.index?.count ?? 0) / 3,
      })),
  };
};
