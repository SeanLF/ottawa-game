import * as THREE from "three";
import { batchIndirectIndex, float, If, int, ivec2, Loop, textureLoad, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import { uni } from "../../base/core/runtime-globals.ts";
import { type Harm, rows } from "./dents-and-panes.ts";

const HEAD = 2,
  WIDE = HEAD + rows.most * 2,
  DEPTH = 0.32,
  HIGH = 0.36,
  NONE = 99,
  OUT = 0.12,
  SHAKES = 0.035;
export const dented = (
  p: Node<"vec3">,
  gear: Node<"vec4">,
  table: ReturnType<typeof harmUniform>,
  worn: Node<"bool">,
) => {
  const at = p.toVar(),
    hurt = vec3(0).toVar();
  const row = (column: Node<"int">) =>
    textureLoad(table.value, ivec2(column, int(batchIndirectIndex))).onRenderUpdate(() => table.value);
  If(worn.and(gear.x.lessThanEqual(0.5)), () => {
    const all = row(int(0)).toVar(),
      loose = row(int(1)).toVar(),
      push = vec3(0).toVar();
    Loop({ start: int(0), end: int(all.w), type: "int" }, ({ i }) => {
      const hit = row(i.mul(2).add(HEAD)).toVar(),
        by = row(i.mul(2).add(HEAD + 1)).toVar(),
        d = p.sub(hit.xyz),
        near = d.dot(d).negate().div(hit.w.mul(hit.w)).exp(),
        ripple = p.x
          .mul(23)
          .add(p.y.mul(31))
          .add(float(i))
          .sin()
          .mul(p.z.mul(27).sub(p.y.mul(19)).sin());
      push.addAssign(by.xyz.mul(near).mul(ripple.mul(0.5).add(0.78)));
      hurt.x.addAssign(near.mul(by.w));
    });
    If(
      p.z
        .greaterThan(loose.x)
        .and(p.y.lessThan(loose.y))
        .or(p.z.lessThan(loose.z).and(p.y.lessThan(loose.w))),
      () => {
        hurt.y.assign(1);
        push.z.subAssign(p.z.sign().mul(0.06));
      },
    );
    If(gear.y.greaterThan(0.5), () => {
      const bit = gear.y.sub(1).exp2();
      If(all.x.div(bit).floor().mod(2).greaterThan(0.5), () => {
        hurt.z.assign(gear.z.greaterThan(0.5).select(float(-1), p.y.sub(gear.w).max(0).add(1)));
      });
      If(all.y.div(bit).floor().mod(2).greaterThan(0.5), () => {
        hurt.z.assign(9);
      });
    });
    at.addAssign(push);
  });
  return { at, hurt };
};
export const harmUniform = (): { value: THREE.DataTexture } => ({
  value: Object.assign(new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType), {
    needsUpdate: true,
  }),
});
interface Zone {
  limit: number;
  high: number;
  low: number;
  half: number;
}
interface Loose {
  mesh: THREE.Mesh;
  at: THREE.Vector3;
  side: number;
  end: number;
  tilt: number;
}
interface Entry {
  harm: Harm;
  loose: Loose[];
  x: number;
  z: number;
}
export const battered = (
  scene: THREE.Scene,
  cars: THREE.BatchedMesh,
  table: ReturnType<typeof harmUniform>,
  most: number,
  near: (kind: number) => number,
) => {
  const entries = new Map<number, Entry>(),
    zones = new Map<string, Zone>(),
    move = new THREE.Matrix4(),
    turn = new THREE.Matrix4(),
    tip = new THREE.Euler();
  let cells: Float32Array | null = null,
    skin: THREE.MeshStandardMaterial | null = null;
  const corner = (name: string): THREE.BufferAttribute => cars.geometry.getAttribute(name) as THREE.BufferAttribute;
  const ends = (id: number, end: number): Zone => {
    const key = `${id} ${end}`,
      known = zones.get(key);
    if (known) return known;
    const { vertexStart, vertexCount } = cars.getGeometryRangeAt(id) as { vertexStart: number; vertexCount: number },
      at = corner("position"),
      gear = corner("gear"),
      all: number[] = [];
    let far = 0;
    for (let k = vertexStart; k < vertexStart + vertexCount; k += 1)
      if (gear.getX(k) < 0.5) {
        all.push(k);
        far = Math.max(far, at.getZ(k) * end);
      }
    const limit = far - DEPTH,
      zone = all.filter((k) => at.getZ(k) * end > limit),
      low = Math.min(...zone.map((k) => at.getY(k))),
      made = {
        limit,
        low,
        high: low + HIGH,
        half: Math.max(...zone.filter((k) => at.getY(k) < low + HIGH).map((k) => Math.abs(at.getX(k)))),
      };
    zones.set(key, made);
    return made;
  };
  const cut = (id: number, end: number, side: number, paint: number): Loose | null => {
    const { limit, low, high, half } = ends(id, end),
      { indexStart, indexCount } = cars.getGeometryRangeAt(id) as { indexStart: number; indexCount: number },
      index = cars.geometry.getIndex(),
      at = corner("position"),
      normal = corner("normal"),
      color = corner("color"),
      gear = corner("gear"),
      pivot = new THREE.Vector3(side * half * 0.92, high - 0.06, end * (limit + DEPTH * 0.5)),
      places: number[] = [],
      ways: number[] = [],
      tones: number[] = [],
      own = [paint >> 16, (paint >> 8) & 255, paint & 255].map((v) => (v / 255) ** 2);
    if (!index) return null;
    for (let k = indexStart; k < indexStart + indexCount; k += 3) {
      const three = [0, 1, 2].map((q) => index.getX(k + q));
      if (!three.every((v) => gear.getX(v) < 0.5 && at.getZ(v) * end > limit && at.getY(v) < high)) continue;
      for (const v of three) {
        const painted = Math.abs(color.getW(v) - 0.5) < 0.1;
        places.push(at.getX(v) - pivot.x, at.getY(v) - pivot.y, at.getZ(v) - pivot.z);
        ways.push(normal.getX(v), normal.getY(v), normal.getZ(v));
        tones.push(...[color.getX(v), color.getY(v), color.getZ(v)].map((c, q) => (painted ? c * own[q] : c)));
      }
    }
    if (!places.length) return null;
    skin ??= new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.5,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const shape = new THREE.BufferGeometry()
        .setAttribute("position", new THREE.Float32BufferAttribute(places, 3))
        .setAttribute("normal", new THREE.Float32BufferAttribute(ways, 3))
        .setAttribute("color", new THREE.Float32BufferAttribute(tones, 3)),
      mesh = new THREE.Mesh(shape, skin);
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return { mesh, at: pivot, side, end, tilt: Math.asin(Math.min(0.5, Math.max(0.05, (low - 0.03) / (half * 1.84)))) };
  };
  const drop = (entry: Entry): void => {
    for (const { mesh } of entry.loose) {
      scene.remove(mesh);
      mesh.geometry.dispose();
    }
  };
  const write = (slot: number, id: number, { dents, panes, open = 0, loose }: Harm): void => {
    if (!cells) {
      cells = new Float32Array(WIDE * most * 4);
      table.value.dispose();
      table.value = new THREE.DataTexture(cells, WIDE, most, THREE.RGBAFormat, THREE.FloatType);
    }
    const o = slot * WIDE * 4,
      front = loose.front ? ends(id, 1) : null,
      rear = loose.rear ? ends(id, -1) : null;
    cells.fill(0, o, o + WIDE * 4);
    cells.set(
      [
        panes,
        open,
        0,
        dents.length,
        front?.limit ?? NONE,
        front?.high ?? 0,
        rear ? -rear.limit : -NONE,
        rear?.high ?? 0,
      ],
      o,
    );
    dents.forEach(({ at, push, wide, bare }, k) => cells?.set([...at, wide, ...push, bare], o + (HEAD + k * 2) * 4));
    table.value.needsUpdate = true;
  };
  const clean = (slot: number): void => {
    const had = entries.get(slot);
    if (!had) return;
    drop(had);
    entries.delete(slot);
  };
  return {
    stain: (slot: number, kind: number, paint: number, harm: Harm | undefined, place: THREE.Matrix4): number => {
      if (!harm) {
        if (entries.size) clean(slot);
        return paint;
      }
      const id = near(kind),
        e = place.elements;
      let entry = entries.get(slot);
      if (entry?.harm !== harm) {
        const same = entry && entry.harm.loose.front === harm.loose.front && entry.harm.loose.rear === harm.loose.rear;
        if (entry && !same) drop(entry);
        entry = {
          harm,
          x: e[12],
          z: e[14],
          loose:
            entry && same
              ? entry.loose
              : (
                  [
                    [harm.loose.front, 1],
                    [harm.loose.rear, -1],
                  ] as const
                ).flatMap(([side, end]) => (side ? (cut(id, end, side, paint) ?? []) : [])),
        };
        entries.set(slot, entry);
        write(slot, id, harm);
      }
      const shakes = Math.min(1, Math.hypot(e[12] - entry.x, e[14] - entry.z) * 12) * SHAKES;
      entry.x = e[12];
      entry.z = e[14];
      for (const { mesh, at, side, end, tilt } of entry.loose)
        mesh.matrix
          .copy(place)
          .multiply(move.makeTranslation(at))
          .multiply(
            turn.makeRotationFromEuler(
              tip.set(0, side * end * OUT, side * (tilt + Math.sin(uni.uT.value * 19 + slot) * shakes)),
            ),
          );
      return -1 - paint;
    },
    clean,
  };
};
