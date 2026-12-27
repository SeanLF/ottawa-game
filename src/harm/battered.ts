import * as THREE from "three";
import { uni } from "../core/core";
import { type Harm, rows } from "./harm.ts";

/** Row by row for each car: broken windows, open ones and count, where the loose bumpers begin, then two places for each dent. */
const HEAD = 2,
  WIDE = HEAD + rows.most * 2,
  DEPTH = 0.32,
  HIGH = 0.36,
  NONE = 99,
  OUT = 0.12,
  SHAKES = 0.035;
/** Read only for a car whose paint is negative, so a whole one costs one comparison. */
export const HARMED = {
  vertex: `
uniform highp sampler2D uHarm;
varying vec4 vHarm;
varying vec3 vBody;
void harmed(int row, inout vec3 p) {
  vHarm.w = 1.0; vBody = p;
  if (gear.x > 0.5) return;
  vec4 all = texelFetch(uHarm, ivec2(0, row), 0), loose = texelFetch(uHarm, ivec2(1, row), 0); vec3 push = vec3(0.0);
  for (int k = 0; k < int(all.w); k += 1) {
    vec4 at = texelFetch(uHarm, ivec2(${HEAD} + k * 2, row), 0), by = texelFetch(uHarm, ivec2(${HEAD + 1} + k * 2, row), 0);
    vec3 d = p - at.xyz; float near = exp(-dot(d, d) / (at.w * at.w));
    push += by.xyz * near * (0.78 + 0.5 * sin(p.x * 23.0 + p.y * 31.0 + float(k)) * sin(p.z * 27.0 - p.y * 19.0));
    vHarm.x += near * by.w;
  }
  if ((p.z > loose.x && p.y < loose.y) || (p.z < loose.z && p.y < loose.w)) { vHarm.y = 1.0; push.z -= sign(p.z) * 0.06; }
  if (gear.y > 0.5 && mod(floor(all.x / exp2(gear.y - 1.0)), 2.0) > 0.5) vHarm.z = gear.z > 0.5 ? -1.0 : 1.0 + max(0.0, p.y - gear.w);
  if (gear.y > 0.5 && mod(floor(all.y / exp2(gear.y - 1.0)), 2.0) > 0.5) vHarm.z = 9.0;
  p += push;
}`,
  fragment: `
varying vec4 vHarm;
varying vec3 vBody;
float grit(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float grain(vec2 p) { vec2 c = floor(p), f = p - c; f *= f * (3.0 - 2.0 * f); return mix(mix(grit(c), grit(c + vec2(1.0, 0.0)), f.x), mix(grit(c + vec2(0.0, 1.0)), grit(c + 1.0), f.x), f.y); }
float web(vec2 p) { vec2 c = floor(p), f = p - c; float a = 8.0, b = 8.0; for (int y = -1; y < 2; y += 1) for (int x = -1; x < 2; x += 1) { vec2 o = vec2(float(x), float(y)); float d = length(o + vec2(grit(c + o), grit(c + o + 37.0)) - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return 1.0 - smoothstep(0.02, 0.11, b - a); }
float harmed(float kind, inout vec3 tone) {
  if (vHarm.z < -0.5) { tone = mix(tone, vec3(0.6, 0.64, 0.65), 0.14 + 0.7 * web(vBody.xy * 11.0)); return 0.45; }
  if (vHarm.z > 0.5) { bool left = vHarm.z - 1.0 < 0.015 + 0.12 * grain(vec2((vBody.x + vBody.z) * 17.0, 3.0)); tone = left ? vec3(0.46, 0.53, 0.52) : vec3(0.012); return left ? 0.2 : 1.0; }
  if (vHarm.y > 0.5) { tone = vec3(0.028); return 1.0; }
  float hurt = min(1.0, vHarm.x);
  if (abs(kind - 0.5) > 0.1) { tone *= 1.0 - 0.5 * hurt; return hurt * 0.5; }
  float streak = grain(vec2(vBody.y * 44.0 + 2.0 * grain(vBody.xz * 6.0), (vBody.x + vBody.z) * 2.6)), bare = smoothstep(0.0, 0.09, streak - 1.0 + 0.55 * hurt);
  tone = mix(tone * (1.0 - 0.25 * hurt), vec3(0.27, 0.28, 0.29), bare);
  return max(bare, 0.4 * hurt);
}`,
  /** Bent metal catches the light in facets. */
  normal:
    "if (vHarm.w > 0.5 && vHarm.x > 0.02 && vHarm.z == 0.0) normal = normalize(mix(normal, normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), min(0.85, vHarm.x * 1.4)));",
};
export const harmUniform = (): { value: THREE.DataTexture } => ({
  value: new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType),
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
/** Draws what has happened to the cars of one yard. `near` finds the good model of a kind of car, from which its bumper is cut. */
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
  /** The skin of the bumper, cut out of the car it belongs to. */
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
    /** The paint of the car in this slot as the shader wants it; `place` is where it is drawn in this picture. */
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
    /** Nothing is drawn in this slot any more. */
    clean,
  };
};
