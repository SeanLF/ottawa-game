import * as THREE from 'three/webgpu';
import { FLAT } from '../core/footing.js';
import { bridgeRise, rng } from '../core/geom.js';
import { level, onLevel } from '../core/lanes.js';
import { crowd } from './crowd.js';
import { uSnow } from './uniforms.js';

const ALONE = 1.7;
const SKATE = 0.05;

function pause(W, x, z, y, R) {
  const turn = R() * 6.28;
  const many = R() < 0.4 ? 1 : 2 + ((R() * R() * 4) | 0);
  const r = many === 1 ? -ALONE : 0.3 + many * 0.12;
  for (let k = 0; k < many; k++) {
    const a = turn + ((k + (R() - 0.5) * 0.3) / many) * 6.28;
    W.push(x + Math.sin(a) * r, z + Math.cos(a) * r, x, z, 0, 0, R(), y);
  }
}

export function makeStreetLife({ G, B, lines, ride, edge, folk, cast, phone, rim }) {
  const group = new THREE.Group();
  const flat = new Map();
  function isFlat(b) {
    if (B.park[b] || B.paths[b]) return false;
    if (!flat.has(b)) flat.set(b, !B.ring(b).some((x, i, ring) => !(i % 2) && rim.heightAt(x, ring[i + 1]) < FLAT));
    return flat.get(b);
  }
  const bcell = new Map();
  for (let i = 0; i < B.n; i++) {
    const [x, z] = B.at(i),
      k = Math.floor(x / 250) * 10007 + Math.floor(z / 250);
    (bcell.get(k) ?? bcell.set(k, []).get(k)).push(i);
  }
  let crowds = [],
    cAt = new THREE.Vector3(1e9, 0, 0);
  const clear = () => {
    for (const m of crowds) {
      group.remove(m);
      m.traverse((o) => o.geometry.dispose());
    }
    crowds = [];
    folk.set([], [], cAt);
  };
  function fill(c, wide) {
    if (c.distanceTo(cAt) < 120) return;
    cAt.copy(c);
    clear();
    const W = [],
      K = [],
      cx = Math.floor(c.x / 250),
      cz = Math.floor(c.z / 250),
      rad = phone ? 1 : wide ? 4 : 3;
    for (let i = -rad; i <= rad; i++)
      for (let j = -rad; j <= rad; j++)
        for (const b of bcell.get((cx + i) * 10007 + cz + j) || []) {
          const P = B.ring(b),
            R = rng(b + 1),
            [mx, mz] = B.at(b),
            first = W.length;
          for (let q = 0, w = P.length - 2; q < P.length; w = q, q += 2) {
            const ax = P[w],
              az = P[w + 1],
              bx = P[q],
              bz = P[q + 1],
              L = Math.hypot(bx - ax, bz - az);
            if (L < 6) continue;
            let nx = (bz - az) / L,
              nz = -(bx - ax) / L;
            if (((ax + bx) / 2) * nx + ((az + bz) / 2) * nz < mx * nx + mz * nz) {
              nx = -nx;
              nz = -nz;
            }
            for (
              let n =
                (L / (B.dist[b] ? [2.2, 3.2, 2.4, 3.4, 2.4, 4, 3.6, 3.2, 3.8, 5][B.dist[b] - 1] : 7)) * (0.5 + R());
              n > 0;
              n--
            ) {
              const o = 0.9 + R() * 4;
              if (R() < 0.13) {
                const u = 0.1 + R() * 0.8;
                pause(W, ax + (bx - ax) * u + nx * (0.8 + R()), az + (bz - az) * u + nz * (0.8 + R()), 0.15, R);
              } else W.push(ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, 0.9 + R() * 0.7, R(), R(), 0.15);
            }
          }
          const gw = B.paths[b];
          if (gw)
            for (let q = 2; q < gw.length; q += 2) {
              const L = Math.hypot(gw[q] - gw[q - 2], gw[q + 1] - gw[q - 1]);
              if (L > 3 && R() < 0.6) W.push(gw[q - 2], gw[q - 1], gw[q], gw[q + 1], 0.6 + R() * 0.5, R(), R(), 0.3);
            }
          if (B.park[b])
            for (let n = 0; n < (B.park[b] >= 2 ? 70 : 24); n++) {
              const u = ((R() * P.length) / 2) | 0,
                v = ((R() * P.length) / 2) | 0;
              const [ax, az, bx, bz] = [P[u * 2], P[u * 2 + 1], P[v * 2], P[v * 2 + 1]];
              const w = 0.15 + R() * 0.7;
              if (R() < 0.3) pause(W, ax + (bx - ax) * w, az + (bz - az) * w, 0.28, R);
              else W.push(ax, az, bx, bz, 0.6 + R() * 0.7, R(), R(), 0.28);
            }
          if (!isFlat(b)) onLevel(rim.heightAt, W, first);
        }
    const near = (r) => (x, z) => Math.abs(x - c.x) < r && Math.abs(z - c.z) < r,
      nr = near(wide ? 1050 : 850);
    for (const l of [...lines, ride, ...edge]) {
      const tram = lines.includes(l),
        R = rng(l.len | 0);
      for (let i = 1; i < l.c.length; i++) {
        const ax = l.p[i * 2 - 2],
          az = l.p[i * 2 - 1],
          bx = l.p[i * 2],
          bz = l.p[i * 2 + 1],
          L = l.c[i] - l.c[i - 1],
          n = Math.max(1, (L / 22) | 0);
        for (let k = 0; k < n; k++) {
          const r1 = R(),
            r2 = R(),
            r3 = R(),
            r4 = R();
          if (!nr((ax + bx) / 2, (az + bz) / 2) || L < 12) continue;
          if (!tram && !level(rim.heightAt, ax, az, bx, bz)) continue;
          const o = (tram ? 4.75 : 1) * (r1 < 0.5 ? 1 : -1) + (r2 - 0.5) * 0.8,
            nx = ((bz - az) / L) * o,
            nz = (-(bx - ax) / L) * o;
          K.push(ax + nx, az + nz, bx + nx, bz + nz, 4.2 + r3 * 2.4, r4, r2, 0.4);
        }
      }
    }
    for (const [x0, z0, x1, z1, k] of G.bridges) {
      if (!nr(x0, z0)) continue;
      const L = Math.hypot(x1 - x0, z1 - z0),
        n = Math.max(2, (L / 7) | 0),
        R = rng(x0 | 0),
        H = bridgeRise(L, k),
        nx = -(z1 - z0) / L,
        nz = (x1 - x0) / L;
      for (let i = 0; i < n; i++) {
        if (R() < 0.35) continue;
        const a = i / n,
          b = (i + 1) / n,
          o = (R() - 0.5) * (k === 3 ? 1.6 : 3.6);
        W.push(
          x0 + (x1 - x0) * a + nx * o,
          z0 + (z1 - z0) * a + nz * o,
          x0 + (x1 - x0) * b + nx * o,
          z0 + (z1 - z0) * b + nz * o,
          0.5 + R() * 0.4,
          R(),
          R(),
          0.38 + H * Math.sin((Math.PI * (a + b)) / 2),
        );
      }
    }
    if (uSnow.value > 0.5) {
      const R = rng(5);
      for (const p of G.canal)
        for (let i = 2; i < p.length; i += 2) {
          const ax = p[i - 2],
            az = p[i - 1],
            bx = p[i],
            bz = p[i + 1],
            L = Math.hypot(bx - ax, bz - az);
          const ice = rim.waterAt((ax + bx) / 2, (az + bz) / 2);
          if (!nr(ax, az) || L < 8 || ice === undefined) continue;
          for (let n = Math.ceil(L / 3.2); n > 0; n--) {
            const o = (R() - 0.5) * 26,
              nx = ((bz - az) / L) * o,
              nz = (-(bx - ax) / L) * o;
            W.push(ax + nx, az + nz, bx + nx, bz + nz, 2.5 + R() * 3, R(), R(), ice + SKATE);
          }
        }
    }
    if (W.length) crowds.push(crowd(W, false, cast));
    if (K.length) crowds.push(crowd(K, true, cast));
    for (const m of crowds) group.add(m);
    folk.set(W, K, c);
  }
  return {
    group,
    fill,
    clear,
    cells: bcell,
    reset: () => {
      cAt.x = 1e9;
    },
    get busy() {
      return crowds.length > 0;
    },
  };
}
