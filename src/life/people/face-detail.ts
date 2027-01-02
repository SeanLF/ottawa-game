import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelOf } from "../../base/asset-loading/binary.ts";
import { forget, once } from "../../base/core/load-once.ts";
import { phone } from "../../base/quality/settings.ts";
import rules from "./face-detail.json" with { type: "json" };
import { EACH, MOVES, WIDE } from "./face-detail-layout.ts";
import { packed } from "./geometry-packing.ts";
import heads from "./heads.json" with { type: "json" };
import { lender } from "./lending-pool.ts";

export interface Fine {
  geometry: THREE.BufferGeometry;
  goes: THREE.DataTexture;
  balls: THREE.Vector4[];
  spans: THREE.DataTexture;
}
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const load = (id: string): Promise<Fine> =>
  once(`fine ${id}`, async () => {
    const { scene } = await modelOf(loader, `/models/folk/${rules.files}-${id}.glb`),
      mesh = scene.getObjectByProperty("isMesh", true) as THREE.Mesh,
      from = mesh.geometry,
      own = { ...mesh.userData, ...mesh.parent?.userData } as {
        at: number;
        goes: number;
        balls: [number, number, number, number][];
        spans: number[];
      },
      count = from.getAttribute("position").count,
      geometry = new THREE.BufferGeometry();
    for (const [name, of, size, by] of [
      ["position", "position", 3, own.at],
      ["normal", "normal", 3, 1],
      ["uv", "uv", 2, 1],
      ["joints", "skinIndex", 4, 1],
      ["shares", "skinWeight", 4, 1],
      ["kind", "_kind", 2, 1],
    ] as const) {
      const a = from.getAttribute(of),
        data = new Float32Array(count * size);
      for (let k = 0; k < count; k += 1)
        for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q) * by;
      geometry.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    geometry.setIndex(from.getIndex());
    const cells = new Uint16Array(WIDE * Math.ceil((count * EACH) / WIDE) * 4),
      half = THREE.DataUtils.toHalfFloat;
    MOVES.forEach((_, m) => {
      const to = from.getAttribute(`_goes_${m}`),
        way = from.getAttribute(`_way_${m}`);
      for (let k = 0; k < count; k += 1)
        for (let q = 0; q < 3; q += 1) {
          cells[(k * EACH + m * 2) * 4 + q] = half(to.getComponent(k, q) * own.goes);
          cells[(k * EACH + m * 2 + 1) * 4 + q] = half(way.getComponent(k, q) * 2);
        }
    });
    from.dispose();
    const goes = new THREE.DataTexture(cells, WIDE, cells.length / 4 / WIDE, THREE.RGBAFormat, THREE.HalfFloatType),
      spans = new THREE.DataTexture(
        Uint16Array.from(own.spans, half),
        1,
        rules.rows,
        THREE.RGBAFormat,
        THREE.HalfFloatType,
      );
    spans.magFilter = spans.minFilter = THREE.LinearFilter;
    goes.needsUpdate = spans.needsUpdate = true;
    goes.onUpdate = () => {
      goes.userData.sent = true;
    };
    return { geometry: packed(geometry), goes, spans, balls: own.balls.map((b) => new THREE.Vector4(...b)) };
  });
const stays = new Set<string>();
export const fineOf = (id: string): Promise<Fine> => {
  stays.add(id);
  return load(id);
};
export const FACES = phone ? heads.phone.kept : Infinity;
export const faces = lender(
  load,
  (id) => {
    if (stays.has(id)) return;
    void forget<Fine>(`fine ${id}`)?.then(
      ({ geometry, goes, spans }) => {
        for (const one of [geometry, goes, spans]) one.dispose();
      },
      () => {},
    );
  },
  { most: FACES, rests: heads.rests },
);
const empty = (filter: THREE.MagnificationTextureFilter): THREE.Texture => {
  const one = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  one.magFilter = one.minFilter = filter;
  one.needsUpdate = true;
  return one;
};
const noGoes = empty(THREE.NearestFilter),
  noSpan = empty(THREE.LinearFilter);
export const fineUniforms = () => ({
  uGoes: { value: noGoes },
  uSpan: { value: noSpan },
  uFrom: { value: 0 },
  uBalls: { value: [new THREE.Vector4(), new THREE.Vector4()] },
  uBrow: {
    value: new THREE.Vector4(0.08, 0.1, 0.1, 0),
  },
});
export type FineUniforms = ReturnType<typeof fineUniforms>;
export const blended = (face: Fine, head: Fine, share: (u: number, v: number) => number): Fine => {
  const geometry = new THREE.BufferGeometry(),
    kind = face.geometry.getAttribute("joints"),
    uv = face.geometry.getAttribute("uv"),
    much = Float32Array.from({ length: kind.count }, (_, k) =>
      kind.getW(k) > 1.5 ? 1 : share(uv.getX(k) * 3 - 2, uv.getY(k) * 2),
    );
  for (const [name, a] of Object.entries(face.geometry.attributes)) geometry.setAttribute(name, a);
  for (const name of ["position", "normal"]) {
    const a = face.geometry.getAttribute(name).array,
      b = head.geometry.getAttribute(name).array;
    geometry.setAttribute(
      name,
      new THREE.BufferAttribute(
        Float32Array.from(a, (v, i) => b[i] + (v - b[i]) * much[Math.floor(i / 3)]),
        3,
      ),
    );
  }
  for (const name of ["joints", "shares"]) {
    const field = head.geometry.getAttribute(name).clone(),
      marks = face.geometry.getAttribute(name);
    for (let k = 0; k < field.count; k += 1) field.setW(k, marks.getW(k));
    geometry.setAttribute(name, field);
  }
  geometry.setIndex(face.geometry.getIndex());
  return { ...face, geometry };
};
export const clears = (u: FineUniforms): void => {
  u.uGoes.value = noGoes;
  u.uSpan.value = noSpan;
};
export const puts = (u: FineUniforms, f: Fine, from = 0): void => {
  u.uGoes.value = f.goes;
  u.uSpan.value = f.spans;
  u.uFrom.value = from;
  u.uBalls.value[0].copy(f.balls[0]);
  u.uBalls.value[1].copy(f.balls[1]);
};
