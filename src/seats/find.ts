import * as THREE from "three";

/** A place to sit in the space of its own thing: the middle of the seat, the way he looks as `dx`, `dz`, and how good it is. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  worth: number;
}
const GRID = 0.1,
  ABOVE = 1.35,
  LOW = 0.3,
  HIGH = 0.66,
  PATCH = 0.13,
  FLAT = 0.07,
  APART = 0.5,
  WAYS = 16,
  KNEES = [0.12, 0.3],
  SHIN = [0.3, 0.42, 0.55],
  BACK = [0.14, 0.2, 0.26, 0.32],
  NARROW = [-0.1, 0.1],
  BIG = 60_000,
  TABLE = [0.6, 0.86],
  MOST = 400,
  WIDTH = [-0.18, 0, 0.18],
  THIGH = 0.27,
  FINE = 0.03;
const DOWN = new THREE.Vector3(0, -1, 0),
  EIGHT = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ];
const SQUARE = Math.cos(0.4),
  SIDE = 0.8;
/** Things are built square, so nobody looks a little askew, and at the end of a bench he looks as the one beside him does. */
const squared = (all: Spot[]): Spot[] => {
  const straight = all.map(
    (s): Spot =>
      Math.abs(s.dx) > SQUARE
        ? { ...s, dx: Math.sign(s.dx), dz: 0 }
        : Math.abs(s.dz) > SQUARE
          ? { ...s, dx: 0, dz: Math.sign(s.dz) }
          : s,
  );
  return straight.flatMap((s) => {
    const by = straight.find(
      (o) =>
        o !== s && o.worth >= s.worth && Math.hypot(o.x - s.x, o.z - s.z) < SIDE && o.dx * s.dx + o.dz * s.dz > 0.6,
    );
    if (!s.dx || !s.dz) return [s];
    return by
      ? [{ ...s, dx: by.dx, dz: by.dz }]
      : straight.some((o) => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < SIDE)
        ? []
        : [s];
  });
};
/** Finds where one can sit on a shape that stands on y = 0: a flat place at the height of a knee with room for the legs before it, or legs under a table when the thing has one. */
export const spotsOf = (shape: THREE.BufferGeometry, tables = false): Spot[] => {
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
    ray = new THREE.Raycaster(),
    box = new THREE.Box3().setFromBufferAttribute(shape.getAttribute("position") as THREE.BufferAttribute),
    from = new THREE.Vector3(),
    way = new THREE.Vector3(),
    tops = new Map<string, number>();
  if ((shape.index?.count ?? shape.getAttribute("position").count) > BIG || box.max.y < LOW) return [];
  const first = (far: number): number | null => {
    ray.set(from, way);
    ray.far = far;
    const [h] = ray.intersectObject(mesh, false);
    return h ? h.distance : null;
  };
  const top = (x: number, z: number): number => {
    const key = `${Math.round(x * 40)},${Math.round(z * 40)}`,
      had = tops.get(key);
    if (had !== undefined) return had;
    from.set(x, ABOVE, z);
    way.copy(DOWN);
    const d = first(ABOVE + 1),
      h = d === null ? 0 : ABOVE - d;
    tops.set(key, h);
    return h;
  };
  const clear = (x: number, y: number, z: number, dx: number, dz: number): boolean =>
    KNEES.every((k) => {
      from.set(x, Math.max(0.1, y - k), z);
      from.x += dx * 0.24;
      from.z += dz * 0.24;
      way.set(dx, 0, dz);
      return first(0.36) === null;
    });
  const found: Spot[] = [],
    nx = (box.max.x - box.min.x) / GRID,
    nz = (box.max.z - box.min.z) / GRID,
    step = GRID * Math.max(1, Math.sqrt((nx * nz) / MOST));
  for (let x = box.min.x + 0.05; x < box.max.x; x += step)
    for (let z = box.min.z + 0.05; z < box.max.z; z += step) {
      const y = top(x, z);
      if (y < LOW || y > HIGH) continue;
      const near = EIGHT.map(([a, b]) => top(x + a * PATCH, z + b * PATCH)),
        level = near.filter((h) => Math.abs(h - y) < FLAT).length;
      if (level < 6) continue;
      let best: Spot | null = null;
      for (let k = 0; k < WAYS; k += 1) {
        const a = (k / WAYS) * Math.PI * 2,
          dx = Math.cos(a),
          dz = Math.sin(a),
          ahead = SHIN.map((d) => top(x + dx * d, z + dz * d)),
          open = ahead.every((h) => h < Math.min(0.25, y - 0.12)),
          table =
            tables &&
            WIDTH.every((w) => {
              const h = top(x + dx * SHIN[2] - dz * w, z + dz * SHIN[2] + dx * w);
              return h > TABLE[0] && h < TABLE[1] && h > y + 0.12;
            });
        if (!(open || table) || !clear(x, y, z, dx, dz)) continue;
        const leant = NARROW.every((w) =>
            BACK.some((h) => {
              from.set(x - dz * w, y + h, z + dx * w);
              way.set(-dx, 0, -dz);
              return first(0.5) !== null;
            }),
          ),
          side = Math.abs(top(x - dz * 0.2, z + dx * 0.2) - y) + Math.abs(top(x + dz * 0.2, z - dx * 0.2) - y),
          worth =
            (leant ? 2 : 0) +
            (table ? 2.6 : 0) +
            level / 9 -
            Math.min(1, side) * 0.5 +
            (Math.abs(dx) < 0.01 || Math.abs(dz) < 0.01 ? 0.8 : 0),
          elbows = [-0.17, 0.17].filter((w) => Math.abs(top(x - dz * w, z + dx * w) - y) < FLAT).length;
        /** Half on the seat and half on its arm rest is no place. */
        if (elbows < 2) continue;
        if (!best || worth > best.worth) best = { x, y, z, dx, dz, worth };
      }
      if (best) found.push(best);
    }
  /** He sits with the edge of the seat under his thighs, however deep it is. */
  const settled = (s: Spot): Spot => {
    const reach = (sign: number): number => {
        let d = 0;
        while (
          d < 0.6 &&
          Math.abs(top(s.x + s.dx * sign * (d + FINE), s.z + s.dz * sign * (d + FINE)) - s.y) < FLAT + d * 0.3
        )
          d += FINE;
        return d;
      },
      front = reach(1),
      by = front - Math.min(THIGH, (front + reach(-1)) / 2),
      x = s.x + s.dx * by,
      z = s.z + s.dz * by;
    return { ...s, x, z, y: Math.abs(top(x, z) - s.y) < 0.2 ? top(x, z) : s.y };
  };
  const kept: Spot[] = [];
  for (const s of found.sort((a, b) => b.worth - a.worth).map(settled))
    if (kept.every((o) => Math.hypot(o.x - s.x, o.z - s.z) > APART)) kept.push(s);
  return squared(kept);
};
