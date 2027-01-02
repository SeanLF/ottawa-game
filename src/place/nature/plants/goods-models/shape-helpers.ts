import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { MeshBVH } from "three-mesh-bvh";

export const lots =
  (seed: number): (() => number) =>
  () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
export const pick = <T>(dice: () => number, list: readonly T[]): T => list[Math.floor(dice() * list.length)];

const FACES = "xXyYzZ";
export const slab = (w: number, h: number, d: number, leave = ""): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, h, d),
    faces = g.getIndex();
  if (!faces) throw new Error("a box has no faces");
  const index = [...faces.array];
  return g.setIndex([...FACES].flatMap((f, i) => (leave.includes(f) ? [] : index.slice(i * 6, i * 6 + 6))));
};

export const soft = (w: number, h: number, d: number, r = 0.012): THREE.BufferGeometry => {
  const half = [w / 2, h / 2, d / 2],
    spots: number[] = [],
    normals: number[] = [],
    index: number[] = [],
    at = (c: number, a: number): number => c * 3 + a,
    sign = (c: number, a: number): number => ((c >> a) & 1 ? 1 : -1);
  for (let c = 0; c < 8; c++)
    for (let a = 0; a < 3; a++)
      for (let k = 0; k < 3; k++) {
        spots.push(sign(c, k) * (half[k] - (k === a ? 0 : r)));
        normals.push(k === a ? sign(c, a) : 0);
      }
  const p = (i: number): THREE.Vector3 => new THREE.Vector3().fromArray(spots, i * 3);
  const tri = (i: number, j: number, k: number) => {
    const [a, b, c] = [p(i), p(j), p(k)],
      out = b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().add(b).add(c));
    index.push(...(out > 0 ? [i, j, k] : [i, k, j]));
  };
  const quad = (i: number, j: number, k: number, l: number) => {
    tri(i, j, k);
    tri(i, k, l);
  };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3,
      e = (a + 2) % 3;
    for (const s of [0, 1 << a])
      quad(at(s, a), at(s | (1 << b), a), at(s | (1 << b) | (1 << e), a), at(s | (1 << e), a));
    for (const s of [0, 1, 2, 3]) {
      const c = (s & 1 ? 1 << b : 0) | (s & 2 ? 1 << e : 0);
      quad(at(c, b), at(c | (1 << a), b), at(c | (1 << a), e), at(c, e));
    }
  }
  for (let c = 0; c < 8; c++) tri(at(c, 0), at(c, 1), at(c, 2));
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(spots, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
    .setIndex(index);
};

type Ring = readonly [number, number, number?, number?, number?];
export const loft = (
  rings: Ring[],
  sides = 8,
  {
    shut = "both",
    wave = () => 1,
    start = 0,
  }: { shut?: string; wave?: (i: number, s: number) => number; start?: number } = {},
): THREE.BufferGeometry => {
  const spots: number[] = [],
    index: number[] = [],
    n = rings.length;
  rings.forEach(([y, rx, rz = rx, cx = 0, cz = 0], i) => {
    for (let s = 0; s < sides; s++) {
      const a = start + (s / sides) * Math.PI * 2,
        k = wave(i, s);
      spots.push(cx + Math.sin(a) * rx * k, y, cz + Math.cos(a) * rz * k);
    }
  });
  const up = rings[n - 1][0] > rings[0][0],
    put = (a: number, b: number, c: number) => index.push(...(up ? [a, b, c] : [a, c, b]));
  for (let i = 0; i + 1 < n; i++)
    for (let s = 0; s < sides; s++) {
      const a = i * sides + s,
        b = i * sides + ((s + 1) % sides);
      put(a, b, b + sides);
      put(a, b + sides, a + sides);
    }
  for (const [ring, name] of [
    [0, "first"],
    [n - 1, "last"],
  ] as [number, string][])
    if (shut === "both" || shut === name) {
      const from = spots.length / 3;
      for (let s = 0; s < sides; s++) spots.push(...spots.slice((ring * sides + s) * 3, (ring * sides + s) * 3 + 3));
      for (let s = 1; s + 1 < sides; s++) ring ? put(from, from + s, from + s + 1) : put(from, from + s + 1, from + s);
    }
  const g = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(spots, 3))
    .setIndex(index);
  g.computeVertexNormals();
  return g;
};

export const rod = (a: number[], b: number[], r: number, sides = 6, shut = "none"): THREE.BufferGeometry => {
  const from = new THREE.Vector3(a[0], a[1], a[2]),
    way = new THREE.Vector3(b[0], b[1], b[2]).sub(from),
    g = loft(
      [
        [0, r],
        [way.length(), r],
      ],
      sides,
      { shut },
    );
  return g
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()))
    .translate(a[0], a[1], a[2]);
};

const buffer = (g: THREE.BufferGeometry, name: string): THREE.BufferAttribute => {
  const a = g.getAttribute(name);
  if (!(a instanceof THREE.BufferAttribute)) throw new Error(`the ${name} attribute is not a buffer`);
  return a;
};
const merge = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const g = mergeGeometries(list);
  if (!g) throw new Error("the parts did not merge");
  return g;
};
const indexOf = (g: THREE.BufferGeometry): THREE.BufferAttribute => {
  const index = g.getIndex();
  if (!index) throw new Error("a geometry has no faces");
  return index;
};
const grain = (g: THREE.BufferGeometry, dice: () => number): THREE.BufferGeometry => {
  g.computeBoundingBox();
  const box = g.boundingBox;
  if (!box) throw new Error("a geometry has no bounds");
  const size = box.getSize(new THREE.Vector3()).toArray(),
    long = size.indexOf(Math.max(...size)),
    p = buffer(g, "position"),
    n = buffer(g, "normal"),
    uv: number[] = [],
    du = dice(),
    dv = dice();
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)],
      bare = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs),
      face = bare.indexOf(Math.max(...bare)),
      rest = [0, 1, 2].filter((a) => a !== face),
      along = rest.includes(long) ? long : rest[0],
      over = rest[0] === along ? rest[1] : rest[0];
    uv.push(at[over] * 0.9 + du, at[along] * 0.9 + dv);
  }
  return g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
};

export class Piece {
  parts: { skin: string; g: THREE.BufferGeometry }[] = [];
  dice = lots(7);
  add(skin: string, shape: THREE.BufferGeometry, colour = "#ffffff", at = [0, 0, 0], turn = [0, 0, 0]): this {
    const g = shape.clone(),
      c = new THREE.Color(colour),
      n = buffer(g, "position").count;
    if (!g.getIndex()) g.setIndex([...Array(n).keys()]);
    if (skin === "wood") grain(g, this.dice);
    else g.deleteAttribute("uv");
    g.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3),
    );
    this.parts.push({
      skin,
      g: g.applyMatrix4(
        new THREE.Matrix4()
          .makeRotationFromEuler(new THREE.Euler(turn[0], turn[1], turn[2]))
          .setPosition(at[0], at[1], at[2]),
      ),
    });
    return this;
  }
  join(other: Piece, at = [0, 0, 0], turn = [0, 0, 0]): this {
    const m = new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(turn[0], turn[1], turn[2]))
      .setPosition(at[0], at[1], at[2]);
    for (const { skin, g } of other.parts) this.parts.push({ skin, g: g.clone().applyMatrix4(m) });
    return this;
  }
  done({ floor = true, dark = 0.72, reach = 0.9 } = {}): {
    skins: Record<string, THREE.BufferGeometry>;
    size: number[];
    tris: number;
  } {
    const box = new THREE.Box3();
    for (const { g } of this.parts) box.union(new THREE.Box3().setFromBufferAttribute(buffer(g, "position")));
    const shift = [-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2],
      skins: Record<string, THREE.BufferGeometry[]> = {};
    for (const { skin, g } of this.parts) (skins[skin] ??= []).push(g.translate(shift[0], shift[1], shift[2]));
    const made: Record<string, THREE.BufferGeometry> = Object.fromEntries(
      Object.entries(skins).map(([skin, list]) => [skin, mergeVertices(merge(list), 1e-5)]),
    );
    const solid = Object.entries(made)
      .filter(([skin]) => skin !== "glass")
      .map(([, g]) =>
        new THREE.BufferGeometry()
          .setAttribute("position", buffer(g, "position").clone())
          .setIndex([...indexOf(g).array]),
      );
    if (floor)
      solid.push(
        new THREE.BufferGeometry()
          .setAttribute("position", new THREE.Float32BufferAttribute([-9, 0, -9, -9, 0, 9, 9, 0, 9, 9, 0, -9], 3))
          .setIndex([0, 1, 2, 0, 2, 3]),
      );
    const tree = new MeshBVH(merge(solid)),
      dice = lots(11);
    for (const [skin, g] of Object.entries(made))
      if (skin !== "glass") {
        const p = buffer(g, "position"),
          n = buffer(g, "normal"),
          c = buffer(g, "color"),
          index = indexOf(g).array,
          mid = new Float32Array(p.count * 3),
          many = new Uint16Array(p.count);
        for (let t = 0; t < index.length; t += 3)
          for (let a = 0; a < 3; a++) {
            const v = index[t + a];
            many[v]++;
            for (let k = 0; k < 3; k++)
              mid[v * 3 + k] +=
                (p.array[index[t] * 3 + k] + p.array[index[t + 1] * 3 + k] + p.array[index[t + 2] * 3 + k]) / 3;
          }
        const spot = new THREE.Vector3(),
          out = new THREE.Vector3(),
          way = new THREE.Vector3(),
          centre = new THREE.Vector3(),
          ray = new THREE.Ray();
        for (let v = 0; v < p.count; v++) {
          spot.fromBufferAttribute(p, v);
          out.fromBufferAttribute(n, v);
          centre.fromArray(mid, v * 3).divideScalar(many[v] || 1);
          spot.lerp(centre, 0.12).addScaledVector(out, 0.006);
          let shade = 0;
          for (let k = 0; k < 64; k++) {
            const z = dice() * 2 - 1,
              a = dice() * Math.PI * 2,
              r = Math.sqrt(1 - z * z);
            ray.origin.copy(spot);
            ray.direction.copy(
              way
                .set(Math.cos(a) * r, z, Math.sin(a) * r)
                .add(out)
                .normalize(),
            );
            const hit = tree.raycastFirst(ray, THREE.DoubleSide);
            if (hit && hit.distance < reach) shade += 1 - hit.distance / reach;
          }
          const light = 1 - (dark * shade) / 64;
          c.setXYZ(v, c.getX(v) * light, c.getY(v) * light, c.getZ(v) * light);
        }
      }
    return {
      skins: made,
      size: box.getSize(new THREE.Vector3()).toArray(),
      tris: Object.values(made).reduce((s, g) => s + indexOf(g).count / 3, 0),
    };
  }
}
