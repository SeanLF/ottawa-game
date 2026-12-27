/** Who walks among others picks the speed nearest to the one he wants with which he meets nobody for the next seconds: optimal reciprocal collision avoidance (van den Berg, Guy, Lin and Manocha), after the RVO2 library, Apache 2.0. It knows circles only, and no map. */
const MOST = 32,
  EPS = 1e-5,
  /** How long it takes to get out of somebody one stands in, in seconds. */ LEAVES = 0.4,
  /** Everybody keeps a little to the right of his way: two who want exactly opposite things would stand before each other for good. */ KEEPS =
    Math.cos(0.06),
  RIGHT = Math.sin(0.06);
export const orca = () => {
  const px = new Float64Array(MOST),
    py = new Float64Array(MOST),
    dx = new Float64Array(MOST),
    dy = new Float64Array(MOST),
    qx = new Float64Array(MOST),
    qy = new Float64Array(MOST),
    ex = new Float64Array(MOST),
    ey = new Float64Array(MOST),
    out = { x: 0, y: 0 };
  let n = 0,
    firm = 0,
    x = 0,
    y = 0,
    vx = 0,
    vy = 0;
  /** The point on line `k` nearest to the wish, inside the circle of the top speed and right of nothing before it. */
  const along = (
    lx: Float64Array,
    ly: Float64Array,
    ux: Float64Array,
    uy: Float64Array,
    k: number,
    top: number,
    wx: number,
    wy: number,
    only: boolean,
  ): boolean => {
    const dot = lx[k] * ux[k] + ly[k] * uy[k],
      room = dot * dot + top * top - lx[k] * lx[k] - ly[k] * ly[k];
    if (room < 0) return false;
    const half = Math.sqrt(room);
    let least = -dot - half,
      last = -dot + half;
    for (let j = 0; j < k; j += 1) {
      const den = ux[k] * uy[j] - uy[k] * ux[j],
        num = ux[j] * (ly[k] - ly[j]) - uy[j] * (lx[k] - lx[j]);
      if (Math.abs(den) <= EPS) {
        if (num < 0) return false;
        continue;
      }
      const t = num / den;
      if (den >= 0) last = Math.min(last, t);
      else least = Math.max(least, t);
      if (least > last) return false;
    }
    const t = only
      ? wx * ux[k] + wy * uy[k] > 0
        ? last
        : least
      : Math.max(least, Math.min(last, ux[k] * (wx - lx[k]) + uy[k] * (wy - ly[k])));
    out.x = lx[k] + t * ux[k];
    out.y = ly[k] + t * uy[k];
    return true;
  };
  /** The first line that cannot be kept, or how many there are. */
  const within = (
    lx: Float64Array,
    ly: Float64Array,
    ux: Float64Array,
    uy: Float64Array,
    many: number,
    top: number,
    wx: number,
    wy: number,
    only: boolean,
  ): number => {
    const far = Math.hypot(wx, wy),
      cut = only ? top : far > top ? top / far : 1;
    out.x = wx * cut;
    out.y = wy * cut;
    for (let k = 0; k < many; k += 1) {
      if (ux[k] * (ly[k] - out.y) - uy[k] * (lx[k] - out.x) <= 0) continue;
      const hadX = out.x,
        hadY = out.y;
      if (!along(lx, ly, ux, uy, k, top, wx, wy, only)) {
        out.x = hadX;
        out.y = hadY;
        return k;
      }
    }
    return many;
  };
  return {
    /** Somebody at a place with the speed he has. */
    begin: (atX: number, atY: number, hasX: number, hasY: number): void => {
      n = firm = 0;
      x = atX;
      y = atY;
      vx = hasX;
      vy = hasY;
    },
    /** A circle he must not enter within `soon` seconds: `room` between the middles, and the `share` of the way that is his to give, 1 for what gives none. What is `hard` comes first and holds also in a crush. */
    near: (
      ox: number,
      oy: number,
      ovx: number,
      ovy: number,
      room: number,
      share: number,
      soon: number,
      hard = false,
    ): void => {
      if (n === MOST || (hard && firm < n)) return;
      const rx = ox - x,
        ry = oy - y,
        sx = vx - ovx,
        sy = vy - ovy,
        d2 = rx * rx + ry * ry,
        r2 = room * room,
        inside = d2 <= r2,
        per = 1 / (inside ? LEAVES : soon),
        wx = sx - per * rx,
        wy = sy - per * ry,
        w2 = wx * wx + wy * wy,
        dot = wx * rx + wy * ry;
      let ux = 0,
        uy = 0;
      if (inside || (dot < 0 && dot * dot > r2 * w2)) {
        const w = Math.sqrt(w2) || EPS,
          by = room * per - w;
        dx[n] = wy / w;
        dy[n] = -wx / w;
        ux = (wx / w) * by;
        uy = (wy / w) * by;
      } else {
        const leg = Math.sqrt(d2 - r2);
        if (rx * wy - ry * wx > 0) {
          dx[n] = (rx * leg - ry * room) / d2;
          dy[n] = (rx * room + ry * leg) / d2;
        } else {
          dx[n] = -(rx * leg + ry * room) / d2;
          dy[n] = -(-rx * room + ry * leg) / d2;
        }
        const by = sx * dx[n] + sy * dy[n];
        ux = by * dx[n] - sx;
        uy = by * dy[n] - sy;
      }
      px[n] = vx + share * ux;
      py[n] = vy + share * uy;
      n += 1;
      if (hard) firm = n;
    },
    /** The speed to take for the one he wants. In a crush it is the one that comes least near to anybody. The answer is used again by the next call. */
    solve: (wantX: number, wantY: number, top: number): { x: number; y: number } => {
      const first = n
        ? within(px, py, dx, dy, n, top, wantX * KEEPS + wantY * RIGHT, wantY * KEEPS - wantX * RIGHT, false)
        : within(px, py, dx, dy, 0, top, wantX, wantY, false);
      let worst = 0;
      for (let i = first; i < n; i += 1) {
        if (dx[i] * (py[i] - out.y) - dy[i] * (px[i] - out.x) <= worst) continue;
        let m = firm;
        for (let j = 0; j < firm; j += 1) {
          qx[j] = px[j];
          qy[j] = py[j];
          ex[j] = dx[j];
          ey[j] = dy[j];
        }
        for (let j = firm; j < i; j += 1) {
          const den = dx[i] * dy[j] - dy[i] * dx[j];
          if (Math.abs(den) <= EPS) {
            if (dx[i] * dx[j] + dy[i] * dy[j] > 0) continue;
            qx[m] = 0.5 * (px[i] + px[j]);
            qy[m] = 0.5 * (py[i] + py[j]);
          } else {
            const t = (dx[j] * (py[i] - py[j]) - dy[j] * (px[i] - px[j])) / den;
            qx[m] = px[i] + t * dx[i];
            qy[m] = py[i] + t * dy[i];
          }
          const ax = dx[j] - dx[i],
            ay = dy[j] - dy[i],
            l = Math.hypot(ax, ay) || 1;
          ex[m] = ax / l;
          ey[m] = ay / l;
          m += 1;
        }
        const hadX = out.x,
          hadY = out.y;
        if (within(qx, qy, ex, ey, m, top, -dy[i], dx[i], true) < m) {
          out.x = hadX;
          out.y = hadY;
        }
        worst = dx[i] * (py[i] - out.y) - dy[i] * (px[i] - out.x);
      }
      return out;
    },
  };
};
