import { inPolygons, lineAt, lineOf } from '../core/geom.js';

export function makeSpots({ G, HL, B, L, height, ride, edge, airport }) {
  const SPOT = {
    hills: [2400, 1500, 4200, -2500, 0, -3200],
    parliament: [-620, 260, -560, 0, 30, 10],
    canal: [980, 210, 2450, 700, 0, 1500],
    kettle: [6200, 900, -2200, 3500, 0, -4200],
    hull: [-150, 300, -900, -1100, 0, -350],
  };
  {
    const v = ([x, z], dx, dz, up, len) => {
      const y = height(x, z),
        X = x + dx,
        Z = z + dz;
      return [X, Math.max(height(X, Z) + 60, y + up), Z, x - dx * len, y, z - dz * len];
    };
    SPOT.lake = v(HL.spot.lake, 2100, 1500, 620, 0.25);
    SPOT.cottage = v(HL.spot.cottage, 620, 620, 210, 0.3);
  }
  {
    const l = edge[0],
      a = lineAt(l, l.len * 0.5, {}),
      b = lineAt(l, l.len * 0.5 + 900, {}),
      h = Math.hypot(b.x - a.x, b.z - a.z),
      nx = (b.z - a.z) / h,
      nz = -(b.x - a.x) / h,
      inside = inPolygons(G.limit, a.x + nx * 60, a.z + nz * 60) ? -1 : 1;
    {
      const a = lineAt(ride, 1300, {}),
        b = lineAt(ride, 1720, {});
      SPOT.canal = [a.x, 62, a.z, b.x, 0, b.z];
    }
    SPOT.edge = [
      a.x + nx * inside * 190,
      170,
      a.z + nz * inside * 190,
      b.x - nx * inside * 40,
      0,
      b.z - nz * inside * 40,
    ];
  }
  {
    const w = lineOf(G.streams.reduce((a, b) => (b.length > a.length ? b : a))),
      a = lineAt(w, w.len * 0.45, {}),
      b = lineAt(w, w.len * 0.45 + 520, {});
    SPOT.wild = [a.x, 105, a.z, b.x, 0, b.z];
    const bs =
        G.bridges
          .filter((b) => b[4] === 1)
          .sort((p, q) => Math.hypot(p[0] - 1500, p[1] - 1500) - Math.hypot(q[0] - 1500, q[1] - 1500))[0] ||
        G.bridges[0],
      L = Math.hypot(bs[2] - bs[0], bs[3] - bs[1]),
      ux = (bs[2] - bs[0]) / L,
      uz = (bs[3] - bs[1]) / L,
      mx = (bs[0] + bs[2]) / 2,
      mz = (bs[1] + bs[3]) / 2;
    SPOT.bridge = [mx - uz * 170 - ux * 60, 58, mz + ux * 170 - uz * 60, mx + uz * 120, 0, mz - ux * 120];
  }
  {
    let k = 0;
    const d = (i) => Math.hypot(...B.at(i).map((v, j) => v - [700, 1500][j]));
    for (let i = 0; i < B.n; i++) if (B.park[i] === 2 && (B.park[k] !== 2 || d(i) < d(k))) k = i;
    const [x, z] = B.at(k);
    SPOT.square = [x - 60, 48, z - 75, x, 0, z];
  }
  G.districts.forEach((d, i) => {
    let k = -1,
      bd = 1e9;
    for (let b = 0; b < B.n; b++)
      if (B.dist[b] === i + 1 && B.park[b] === 2) {
        const [x, z] = B.at(b),
          e = Math.hypot(x - d[1], z - d[2]);
        if (e >= bd) continue;
        bd = e;
        k = b;
      }
    const [x, z] = k < 0 ? [d[1], d[2]] : B.at(k);
    SPOT[`d${i}`] = [x - 62, 52, z - 78, x + 8, 4, z + 10];
  });
  if (airport) {
    const [x, z] = airport;
    SPOT.airport = [x - 500, 330, z - 760, x, 0, z + 60];
  }
  {
    const v = G.arcades.reduce((a, b) => (b[3] > a[3] && Math.hypot(b[0] - 1500, b[1] - 1500) < 5000 ? b : a)),
      s = Math.sin(v[2]),
      c = Math.cos(v[2]),
      l = v[3] / 2 + 26;
    SPOT.arcade = [v[0] - s * l + c * 3, 14, v[1] - c * l - s * 3, v[0], 3, v[1]];
    const b = G.venues.filter((q) => q[1] === 1).sort((p, q) => Math.hypot(p[2], p[3]) - Math.hypot(q[2], q[3]))[0];
    if (b) SPOT.baths = [b[2] - 45, 38, b[3] - 60, b[2], 4, b[3]];
  }
  L.landmarks.forEach((l, i) => {
    if (!l.view) return;
    const reach = Math.max(...l.size, l.height * 1.1) * 1.05 + 45;
    const a = l.turn + 0.55;
    SPOT[`h${i}`] = [
      l.x + Math.sin(a) * reach,
      l.height * 0.7 + reach * 0.32,
      l.z + Math.cos(a) * reach,
      l.x,
      l.height * 0.4,
      l.z,
    ];
  });
  return SPOT;
}
