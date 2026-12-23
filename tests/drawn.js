const { inLocks, LOCKS } = await import(new URL('/js/core/locks.js', window.location.href));
const CELL = 4;
const NEAR = 4;
const AREA = [-330, -360, 350, 150];
const STAIRS = -LOCKS.lane;
const WAY = [
  ...[
    [29, -144],
    [12, -60],
    [19, -32],
    [28, -14],
  ],
  ...[32, 70, 110, 146, 184, 222, 260, 298, 329].map((t) => [t, STAIRS]),
];
const { __o } = window;
const { THREE, scene, play, pl, folk } = __o;
const { floor, max, min, hypot } = Math;
const box = new THREE.Box3();
const corner = new THREE.Vector3();
const shows = (o) => !o || (o.visible && shows(o.parent));

function facesOf(o) {
  const { index, drawRange } = o.geometry;
  const { position, keep } = o.geometry.attributes;
  const end = min(index ? index.count : position.count, drawRange.start + drawRange.count);
  const read = (i) => {
    const k = index ? index.getX(i) : i;
    corner.fromBufferAttribute(position, k).applyMatrix4(o.matrixWorld);
    return [corner.x, corner.y, corner.z, keep ? keep.getX(k) : 1];
  };
  const faces = [];
  for (let i = drawRange.start; i + 2 < end; i += 3) {
    const [a, b, c] = [read(i), read(i + 1), read(i + 2)];
    const [x0, x1] = [min(a[0], b[0], c[0]), max(a[0], b[0], c[0])];
    const [z0, z1] = [min(a[2], b[2], c[2]), max(a[2], b[2], c[2])];
    if (x0 > AREA[2] || x1 < AREA[0] || z0 > AREA[3] || z1 < AREA[1]) continue;
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    if (Math.abs(area) > 1e-6) faces.push({ a, b, c, area, x0, x1, z0, z1 });
  }
  return faces;
}
const known = new Map();

function surface(x, z, r) {
  const grid = new Map();
  scene.updateMatrixWorld();
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.material.transparent || !o.geometry.attributes.position || !shows(o))
      return;
    box.setFromObject(o);
    if (box.min.x > x + r || box.max.x < x - r || box.min.z > z + r || box.max.z < z - r) return;
    if (!known.has(o.geometry)) known.set(o.geometry, facesOf(o));
    for (const face of known.get(o.geometry)) {
      const [i0, i1] = [floor(max(face.x0, x - r) / CELL), floor(min(face.x1, x + r) / CELL)];
      const [j0, j1] = [floor(max(face.z0, z - r) / CELL), floor(min(face.z1, z + r) / CELL)];
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const key = i * 100003 + j;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(face);
        }
    }
  });
  return (px, py, pz) => {
    let best = Number.NEGATIVE_INFINITY;
    for (const { a, b, c, area } of grid.get(floor(px / CELL) * 100003 + floor(pz / CELL)) ?? []) {
      const u = ((b[0] - px) * (c[2] - pz) - (c[0] - px) * (b[2] - pz)) / area;
      const v = ((c[0] - px) * (a[2] - pz) - (a[0] - px) * (c[2] - pz)) / area;
      const w = 1 - u - v;
      if (min(u, v, w) < 0 || a[3] * u + b[3] * v + c[3] * w < 0) continue;
      const y = a[1] * u + b[1] * v + c[1] * w;
      if (y < py + 1.2) best = max(best, y);
    }
    return best;
  };
}

const offBy = (under, { x, y, z }) => ({ x, y, z, off: min(99, y - under(x, y, z)) });
const frame = () => new Promise(requestAnimationFrame);

async function leg([x, z], bike, walked) {
  const off = () => hypot(x - pl.x, z - pl.z);
  for (let slow = 0; off() > NEAR; ) {
    for (let k = 0; k < 10; k++) {
      const goal = Math.atan2(x - pl.x, z - pl.z);
      const turn = Math.atan2(Math.sin(goal - pl.yaw), Math.cos(goal - pl.yaw));
      if (bike) pl.yaw += max(-0.08, min(0.08, turn));
      else {
        pl.yaw = goal;
        play.camera.cut(pl, 'foot');
      }
      const before = off();
      play.update(1 / 30);
      slow = before - off() < 0.02 ? slow + 1 : 0;
      if (slow > 90) return false;
      if (!pl.air && !(pl.down > 0)) walked.push({ x: pl.x, y: pl.y, z: pl.z });
    }
    await frame();
  }
  return true;
}

export function people(r, under = surface(pl.x, pl.z, r + 6)) {
  return [...folk.people.values()]
    .filter((p) => hypot(p.x - pl.x, p.z - pl.z) < r && !p.slot?.seat && p.does !== 'gone')
    .map((p) => ({ ...offBy(under, p), far: hypot(p.x - pl.x, p.z - pl.z) }));
}

export function put(x, z, bike = false) {
  Object.assign(pl, { x, y: 0.3, z, vx: 0, vz: 0, bike, cargo: false, electric: false });
  play.update(1 / 60);
  play.camera.cut(pl, bike ? 'bike' : 'foot');
}

export async function toTheRiver(bike) {
  const [first, ...way] = WAY.map(([t, a]) => inLocks(t, a));
  put(...first, bike);
  const [feet, crowd] = [[], []];
  for (const to of way) {
    const walked = [];
    if (!(await leg(to, bike, walked))) return { stuck: to, feet, crowd };
    const under = surface(to[0], to[1], 95);
    for (let i = 0; i < walked.length; i += 4) feet.push(offBy(under, walked[i]));
    crowd.push(...people(85, under));
  }
  return { feet, crowd };
}
