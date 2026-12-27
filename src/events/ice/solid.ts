// @ts-nocheck
/** Solids as distance functions, to carve with: every part says how far a point is from its skin, less than zero inside. Parts melt into each other over `k` metres, as ice does under a warm iron. */
const less = (a, b) => a.map((v, k) => v - b[k]),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((v) => v / l);
  };
const part = (d, mid, reach, { k = 0.03, cut = false } = {}) => ({ d, mid, reach, k, cut });
/** A smooth line through points that each have a thickness of their own: legs, necks, tails. */
export const limb = (points, { steps = 6, flat = 1, ...more } = {}) => {
  const line = [],
    at = (k) => points[Math.max(0, Math.min(points.length - 1, k))];
  for (let k = 0; k < points.length - 1; k += 1)
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps,
        [p, q, r, u] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
      line.push(
        q.map(
          (v, i) =>
            0.5 *
            (2 * v +
              (r[i] - p[i]) * t +
              (2 * p[i] - 5 * v + 4 * r[i] - u[i]) * t * t +
              (3 * v - p[i] - 3 * r[i] + u[i]) * t ** 3),
        ),
      );
    }
  line.push(points.at(-1));
  const mid = [0, 1, 2].map((i) => (Math.min(...line.map((p) => p[i])) + Math.max(...line.map((p) => p[i]))) / 2),
    reach = Math.max(...line.map((p) => Math.hypot(...less(p.slice(0, 3), mid)) + p[3]));
  return part(
    (x, y, z) => {
      let best = 1e9;
      for (let k = 1; k < line.length; k += 1) {
        const a = line[k - 1],
          b = line[k],
          dx = b[0] - a[0],
          dy = b[1] - a[1],
          dz = b[2] - a[2],
          px = x - a[0],
          py = y - a[1],
          pz = z - a[2],
          t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1))),
          d = Math.hypot(px - dx * t, py - dy * t, (pz - dz * t) / flat) - (a[3] + (b[3] - a[3]) * t);
        if (d < best) best = d;
      }
      return best * Math.min(1, flat);
    },
    mid,
    reach,
    more,
  );
};
const turned = ([a = 0, b = 0, c = 0]) => {
  const [x, y, z] = [a, b, c].map((v) => (v * Math.PI) / 180),
    [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [
    [cy * cz, cz * sx * sy - cx * sz, sx * sz + cx * cz * sy],
    [cy * sz, cx * cz + sx * sy * sz, cx * sy * sz - cz * sx],
    [-sy, cy * sx, cx * cy],
  ];
};
const into = (m, mid) => (x, y, z) => {
  const a = x - mid[0],
    b = y - mid[1],
    c = z - mid[2];
  return [
    m[0][0] * a + m[1][0] * b + m[2][0] * c,
    m[0][1] * a + m[1][1] * b + m[2][1] * c,
    m[0][2] * a + m[1][2] * b + m[2][2] * c,
  ];
};
export const ball = (mid, size, { turn = [], ...more } = {}) => {
  const [rx, ry, rz] = Array.isArray(size) ? size : [size, size, size],
    to = into(turned(turn), mid);
  return part(
    (x, y, z) => {
      const [a, b, c] = to(x, y, z),
        k0 = Math.hypot(a / rx, b / ry, c / rz),
        k1 = Math.hypot(a / rx ** 2, b / ry ** 2, c / rz ** 2);
      return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
    },
    mid,
    Math.max(rx, ry, rz),
    more,
  );
};
export const box = (mid, half, { round = 0.02, turn = [], ...more } = {}) => {
  const to = into(turned(turn), mid);
  return part(
    (x, y, z) => {
      const q = to(x, y, z).map((v, k) => Math.abs(v) - half[k] + round);
      return Math.hypot(...q.map((v) => Math.max(0, v))) + Math.min(0, Math.max(...q)) - round;
    },
    mid,
    Math.hypot(...half),
    more,
  );
};
/** A round tower or cone that stands on `foot`. */
export const drum = (foot, high, low, top, { round = 0.01, ...more } = {}) => {
  const mid = [foot[0], foot[1] + high / 2, foot[2]];
  return part(
    (x, y, z) => {
      const u = Math.max(0, Math.min(1, (y - foot[1]) / high)),
        a =
          (Math.hypot(x - mid[0], z - mid[2]) - (low + (top - low) * u)) *
            Math.cos(Math.atan2(Math.abs(low - top), high)) +
          round,
        b = Math.abs(y - mid[1]) - high / 2 + round;
      return Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b)) - round;
    },
    mid,
    Math.hypot(high / 2, Math.max(low, top)),
    more,
  );
};
/** An outline on a plane, `thick` metres deep: fins, wings, leaves. `u` and `v` span the plane; `bend` curls it along u, `slim` thins it towards the far end. */
export const plate = (
  outline,
  { at = [0, 0, 0], u = [1, 0, 0], v = [0, 1, 0], thick = 0.05, round = 0.02, bend = 0, slim = 0, ...more } = {},
) => {
  const a = unit(u),
    w = unit(cross(a, v)),
    b = cross(w, a),
    far = Math.max(...outline.map((p) => Math.hypot(...p))),
    n = outline.length;
  return part(
    (x, y, z) => {
      const q = [x - at[0], y - at[1], z - at[2]],
        px = dot(q, a),
        py = dot(q, b),
        pz = dot(q, w) - bend * px * px;
      let d = 1e9,
        s = 1;
      for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
        const [ix, iy] = outline[i],
          [jx, jy] = outline[j],
          ex = jx - ix,
          ey = jy - iy,
          wx = px - ix,
          wy = py - iy,
          t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))),
          dx = wx - ex * t,
          dy = wy - ey * t,
          c = [py >= iy, py < jy, ex * wy > ey * wx];
        d = Math.min(d, dx * dx + dy * dy);
        if (c.every(Boolean) || !c.some(Boolean)) s = -s;
      }
      const e = s * Math.sqrt(d) + round,
        half = (thick / 2) * (1 - slim * Math.min(1, Math.hypot(px, py) / far)),
        f = Math.abs(pz) - half + Math.min(round, half * 0.9);
      return (
        (Math.hypot(Math.max(0, e), Math.max(0, f)) + Math.min(0, Math.max(e, f)) - Math.min(round, half * 0.9)) *
        (bend ? 0.75 : 0.95)
      );
    },
    at,
    far + thick + Math.abs(bend) * far * far,
    more,
  );
};
export const hoop = (mid, wide, thick, { turn = [], ...more } = {}) => {
  const to = into(turned(turn), mid);
  return part(
    (x, y, z) => {
      const [a, b, c] = to(x, y, z);
      return Math.hypot(Math.hypot(a, b) - wide, c) - thick;
    },
    mid,
    wide + thick,
    more,
  );
};
/** The same part again on the other side of x = 0. */
export const both = (...parts) =>
  parts.flatMap((p) => [p, { ...p, d: (x, y, z) => p.d(-x, y, z), mid: [-p.mid[0], p.mid[1], p.mid[2]] }]);
/** Moved, turned round the upright and made larger as a whole. */
export const set = (parts, [x0, y0, z0], face = 0, size = 1) => {
  const c = Math.cos((face * Math.PI) / 180),
    s = Math.sin((face * Math.PI) / 180);
  return parts.map((p) => ({
    ...p,
    k: p.k * size,
    reach: p.reach * size,
    mid: [x0 + (p.mid[0] * c + p.mid[2] * s) * size, y0 + p.mid[1] * size, z0 + (p.mid[2] * c - p.mid[0] * s) * size],
    d: (x, y, z) => {
      const a = (x - x0) / size,
        b = (y - y0) / size,
        q = (z - z0) / size;
      return p.d(a * c - q * s, b, q * c + a * s) * size;
    },
  }));
};
export const cut = (p, k = 0.01) => ({ ...p, cut: true, k });
/** All parts as one skin. */
export const whole = (parts) => (x, y, z) => {
  let d = 1e9;
  for (const p of parts) {
    const far = Math.hypot(x - p.mid[0], y - p.mid[1], z - p.mid[2]) - p.reach;
    if (p.cut) {
      if (-far < d - p.k) continue;
      const e = -p.d(x, y, z),
        h = Math.max(0, p.k - Math.abs(d - e)) / (p.k || 1);
      d = Math.max(d, e) + h * h * p.k * 0.25;
    } else {
      if (far > d + p.k) continue;
      const e = p.d(x, y, z),
        h = Math.max(0, p.k - Math.abs(d - e)) / (p.k || 1);
      d = Math.min(d, e) - h * h * p.k * 0.25;
    }
  }
  return d;
};
