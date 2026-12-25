import * as THREE from "three";

/** A place to sit in the space of its own thing: the middle of the seat, the way he looks as `dx`, `dz`, and how good it is. */
export interface Spot { x: number; y: number; z: number; dx: number; dz: number; worth: number }
const GRID = 0.1, ABOVE = 1.35, LOW = 0.3, HIGH = 0.66, PATCH = 0.13, FLAT = 0.07, APART = 0.55, WAYS = 16, KNEES = [0.12, 0.3], SHIN = [0.3, 0.42, 0.55], BACK = [0.22, 0.32, 0.42], BIG = 60_000, TABLE = [0.6, 0.86], MOST = 400;
const DOWN = new THREE.Vector3(0, -1, 0), EIGHT = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
/** Finds where one can sit on a shape that stands on y = 0: a flat place at the height of a knee with room for the legs before it. */
export const spotsOf = (shape: THREE.BufferGeometry): Spot[] => {
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), box = new THREE.Box3().setFromBufferAttribute(shape.getAttribute("position") as THREE.BufferAttribute), from = new THREE.Vector3(), way = new THREE.Vector3(), tops = new Map<string, number>();
  if ((shape.index?.count ?? shape.getAttribute("position").count) > BIG || box.max.y < LOW) return [];
  const first = (far: number): number | null => { ray.set(from, way); ray.far = far; const [h] = ray.intersectObject(mesh, false); return h ? h.distance : null; };
  const top = (x: number, z: number): number => {
    const key = `${Math.round(x * 40)},${Math.round(z * 40)}`, had = tops.get(key);
    if (had !== undefined) return had;
    from.set(x, ABOVE, z);
    way.copy(DOWN);
    const d = first(ABOVE + 1), h = d === null ? 0 : ABOVE - d;
    tops.set(key, h);
    return h;
  };
  const clear = (x: number, y: number, z: number, dx: number, dz: number): boolean => KNEES.every((k) => { from.set(x, Math.max(0.1, y - k), z); from.x += dx * 0.24; from.z += dz * 0.24; way.set(dx, 0, dz); return first(0.36) === null; });
  const found: Spot[] = [], nx = (box.max.x - box.min.x) / GRID, nz = (box.max.z - box.min.z) / GRID, step = GRID * Math.max(1, Math.sqrt((nx * nz) / MOST));
  for (let x = box.min.x + 0.05; x < box.max.x; x += step) for (let z = box.min.z + 0.05; z < box.max.z; z += step) {
    const y = top(x, z);
    if (y < LOW || y > HIGH) continue;
    const near = EIGHT.map(([a, b]) => top(x + a * PATCH, z + b * PATCH)), level = near.filter((h) => Math.abs(h - y) < FLAT).length;
    if (level < 6) continue;
    let best: Spot | null = null;
    for (let k = 0; k < WAYS; k += 1) {
      const a = (k / WAYS) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), ahead = SHIN.map((d) => top(x + dx * d, z + dz * d)), open = ahead.every((h) => h < Math.min(0.25, y - 0.12)), table = ahead[2] > TABLE[0] && ahead[2] < TABLE[1] && ahead[2] > y + 0.12;
      if (!(open || table) || !clear(x, y, z, dx, dz)) continue;
      const back = Math.max(...BACK.map((d) => top(x - dx * d, z - dz * d))), side = Math.abs(top(x - dz * 0.2, z + dx * 0.2) - y) + Math.abs(top(x + dz * 0.2, z - dx * 0.2) - y), worth = (back > y + 0.12 ? 2 : 0) + (table ? 2.6 : 0) + level / 9 - Math.min(1, side) * 0.5 + (Math.abs(dx) < 0.01 || Math.abs(dz) < 0.01 ? 0.35 : 0);
      if (!best || worth > best.worth) best = { x, y, z, dx, dz, worth };
    }
    if (best) found.push(best);
  }
  const kept: Spot[] = [];
  for (const s of found.sort((a, b) => b.worth - a.worth)) if (kept.every((o) => Math.hypot(o.x - s.x, o.z - s.z) > APART)) kept.push(s);
  return kept;
};
