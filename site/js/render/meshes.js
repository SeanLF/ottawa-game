import * as THREE from 'three/webgpu';

export function flatMesh(polys, y, mat, uvs) {
  const p = [],
    id = [];
  for (const rings of polys) {
    const R = rings.map((r) => {
      const a = [];
      for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i], r[i + 1]));
      return a;
    });
    const o = p.length / 3,
      T = THREE.ShapeUtils.triangulateShape(R[0], R.slice(1)),
      all = R.flat();
    for (const q of all) p.push(q.x, y, q.y);
    for (const t of T) {
      const [a, b, c] = t.map((i) => all[i]);
      (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0
        ? id.push(o + t[0], o + t[2], o + t[1])
        : id.push(o + t[0], o + t[1], o + t[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(id);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

export function walls(polys, y0, y1, mat) {
  const p = [],
    id = [];
  for (const rings of polys)
    for (const r of rings)
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length,
          o = p.length / 3;
        p.push(r[i], y0, r[i + 1], r[j], y0, r[j + 1], r[j], y1, r[j + 1], r[i], y1, r[i + 1]);
        id.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(id);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

export function ribbon(pts, half, y, mat, closed) {
  const p = [],
    uv = [],
    id = [],
    n = pts.length / 2;
  let d = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1),
      b = Math.min(n - 1, i + 1);
    let dx = pts[b * 2] - pts[a * 2],
      dz = pts[b * 2 + 1] - pts[a * 2 + 1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    if (i) d += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    p.push(
      pts[i * 2] - dz * half,
      y,
      pts[i * 2 + 1] + dx * half,
      pts[i * 2] + dz * half,
      y,
      pts[i * 2 + 1] - dx * half,
    );
    uv.push(half, d, -half, d);
    if (i) {
      const o = i * 2;
      id.push(o - 2, o - 1, o, o - 1, o + 1, o);
    }
  }
  return { p, uv, id };
}

export function ribbons(lines, half, y, mat) {
  const P = [],
    Q = [],
    I = [];
  for (const l of lines) {
    const r = ribbon(l, half, y),
      o = P.length / 3;
    for (const v of r.p) P.push(v);
    for (const v of r.uv) Q.push(v);
    for (const v of r.id) I.push(v + o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Float32Array(P.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(I);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.material.side = THREE.DoubleSide;
  return m;
}
