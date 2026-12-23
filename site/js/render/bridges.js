import * as THREE from 'three/webgpu';
import { bridgeRise } from '../core/geom.js';

export function makeBridges(G) {
  const P = [],
    C = [],
    I = [],
    col = new THREE.Color(),
    quad = (a, b, c, d, h) => {
      const o = P.length / 3;
      P.push(...a, ...b, ...c, ...d);
      col.set(h);
      for (let i = 0; i < 4; i++) C.push(col.r, col.g, col.b);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
  const beam = (a, b, w, h) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      L = Math.hypot(dx, dy, dz) || 1,
      hx = Math.hypot(dx, dz) || 1e-6;
    let s = Math.hypot(dx, dz) < 0.01 ? [w, 0, 0] : [(-dz / hx) * w, 0, (dx / hx) * w],
      u = [((dy / L) * s[2]) / w - 0, 0, 0];
    u = [
      (dy / L) * (s[2] / w) - (dz / L) * 0,
      (dz / L) * (s[0] / w) - (dx / L) * (s[2] / w),
      (-dy / L) * (s[0] / w),
    ].map((v) => v * w);
    const q = (p, i, j) => [0, 1, 2].map((k) => p[k] + s[k] * i + u[k] * j),
      r = [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ];
    for (let i = 0; i < 4; i++) {
      const m = r[i],
        n = r[(i + 1) % 4];
      quad(q(a, ...m), q(b, ...m), q(b, ...n), q(a, ...n), h);
    }
  };
  for (const [x0, z0, x1, z1, k] of G.bridges) {
    const L = Math.hypot(x1 - x0, z1 - z0),
      nx = -(z1 - z0) / L,
      nz = (x1 - x0) / L,
      N = k === 3 ? 8 : Math.max(8, Math.min(60, (L / 7) | 0)),
      R = bridgeRise(L, k),
      w = k === 3 ? 1.5 : k === 2 ? 4 : 2.8,
      red = '#c23a26',
      deck = k === 3 ? '#a4402c' : '#b98a5c',
      rail = k === 3 ? red : k === 2 ? '#f4efe4' : k === 1 ? '#e8e2d4' : '#8d8272',
      at = (t, s, y) => [
        x0 + (x1 - x0) * t + nx * s,
        0.35 + R * Math.sin(Math.PI * t) + y,
        z0 + (z1 - z0) * t + nz * s,
      ];
    for (let i = 0; i < N; i++) {
      const a = i / N,
        b = (i + 1) / N;
      quad(at(a, w, 0), at(b, w, 0), at(b, -w, 0), at(a, -w, 0), deck);
      for (const s of [w, -w]) {
        quad(at(a, s, 0), at(b, s, 0), at(b, s, -0.7), at(a, s, -0.7), rail);
        beam(at(a, s, 1.15), at(b, s, 1.15), 0.07, rail);
        beam(at(a, s, 0), at(a, s, 1.2), 0.06, rail);
      }
      quad(at(a, w, -0.7), at(b, w, -0.7), at(b, -w, -0.7), at(a, -w, -0.7), rail);
      if (k === 0) {
        const u = (t) => Math.max(-6, -0.7 - 7 * Math.abs(t * 2 - 1) ** 2.4);
        for (const s of [w, -w]) quad(at(a, s, -0.6), at(b, s, -0.6), at(b, s, u(b)), at(a, s, u(a)), '#a99c86');
        quad(at(a, w, u(a)), at(b, w, u(b)), at(b, -w, u(b)), at(a, -w, u(a)), '#8f8371');
      }
    }
    if (k === 1 || k === 2) {
      const n = Math.max(1, Math.round(L / (k === 2 ? 170 : 60)) - (L < 60 ? 0 : 1));
      for (let i = 1; i <= n; i++) {
        const t = i / (n + 1);
        if (k === 1) {
          for (const s of [w * 0.6, -w * 0.6])
            beam(at(t, s, -0.6), [at(t, s, 0)[0], -7, at(t, s, 0)[2]], 0.5, '#b9ae9b');
        } else {
          const top = at(t, 0, 34);
          beam([top[0], -7, top[2]], at(t, 0, -0.6), 1.1, '#d9d2c4');
          for (const s of [w + 0.4, -w - 0.4]) beam(at(t, s, -0.6), top, 0.45, '#f4efe4');
          for (let c = 1; c <= 6; c++)
            for (const g of [-1, 1])
              for (const s of [w, -w]) {
                const tt = t + (g * c * 12.5) / L;
                if (tt > 0 && tt < 1) beam(top, at(tt, s, 0.1), 0.07, '#ffffff');
              }
        }
      }
    }
  }
  for (const p of G.tbridges) {
    let d = 0,
      nxt = 18;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2],
        az = p[i - 1],
        bx = p[i],
        bz = p[i + 1],
        L = Math.hypot(bx - ax, bz - az) || 1,
        nx = (-(bz - az) / L) * 6.7,
        nz = ((bx - ax) / L) * 6.7;
      for (const s of [1, -1]) {
        quad(
          [ax + nx * s, 1.3, az + nz * s],
          [bx + nx * s, 1.3, bz + nz * s],
          [bx + nx * s, -1.5, bz + nz * s],
          [ax + nx * s, -1.5, az + nz * s],
          '#6fa592',
        );
      }
      quad(
        [ax + nx, -1.4, az + nz],
        [bx + nx, -1.4, bz + nz],
        [bx - nx, -1.4, bz - nz],
        [ax - nx, -1.4, az - nz],
        '#4f6f66',
      );
      for (; nxt < d + L; nxt += 42) {
        const t = (nxt - d) / L,
          x = ax + (bx - ax) * t,
          z = az + (bz - az) * t;
        beam([x + nx * 0.7, -1.3, z + nz * 0.7], [x + nx * 0.7, -7, z + nz * 0.7], 1.1, '#a99c86');
        beam([x - nx * 0.7, -1.3, z - nz * 0.7], [x - nx * 0.7, -7, z - nz * 0.7], 1.1, '#a99c86');
      }
      d += L;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.Mesh(
    g,
    new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }),
  );
  m.castShadow = m.receiveShadow = true;
  return m;
}
