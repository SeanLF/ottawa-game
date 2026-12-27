import type { Spot } from "../houses/outline.ts";

/** Puts the tracks of a map drawn by hand into the order that rails need: beside each other at a fixed distance, or joined by a switch. src/old/ohm.ts runs it once. */
interface Tie {
  x: number;
  y: number;
  hx: number;
  hy: number;
}
/** One end of track `own` that lies on track `on`. */
interface Joint {
  own: number;
  at: number;
  on: number;
  x: number;
  y: number;
}
/** `GAP`: metres between the middles of two tracks. `EASY` and `TIGHT`: the widest and the sharpest curve of a switch, by radius. `REACH`: how far a switch reaches along its tracks. */
export const GAP = 4,
  REACH = 45;
const PACE = 5,
  SAME = 1.5,
  EASY = 180,
  TIGHT = 60,
  SEEN = 9,
  CELL = 32,
  ROUNDS = 900,
  HOLDS = 0.02,
  SMOOTHS = 0.25,
  MOST = 7,
  STRAIGHT = -0.8,
  CROSSES = 0.88,
  THROAT = 70,
  PUSH = 0.4;
const far = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);
const heading = (line: readonly Spot[], from: number): Spot => {
  const step = from ? -1 : 1,
    [x, y] = line[from];
  let k = from + step;
  while (k + step >= 0 && k + step < line.length && far(...line[k], x, y) < 12) k += step;
  const l = far(...line[k], x, y) || 1;
  return [(line[k][0] - x) / l, (line[k][1] - y) / l];
};
/** The nearest place on a line of places. */
const onLine = (line: readonly Spot[], x: number, y: number): { off: number; x: number; y: number } => {
  let best = { off: Infinity, x, y };
  for (let k = 1; k < line.length; k += 1) {
    const [[ax, ay], [bx, by]] = [line[k - 1], line[k]],
      ex = bx - ax,
      ey = by - ay,
      t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))),
      px = ax + ex * t,
      py = ay + ey * t,
      off = far(px, py, x, y);
    if (off < best.off) best = { off, x: px, y: py };
  }
  return best;
};
/** Lines that go on where another ends are one track, unless a third runs through that place. */
const merged = (all: readonly Spot[][]): Spot[][] => {
  const lines = all.map((l) => [...l]);
  for (;;) {
    let best: { a: number; b: number; ea: number; eb: number; dot: number } | null = null;
    for (let a = 0; a < lines.length; a += 1)
      for (let b = a + 1; b < lines.length; b += 1)
        for (const ea of [0, lines[a].length - 1])
          for (const eb of [0, lines[b].length - 1]) {
            const [p, q] = [lines[a][ea], lines[b][eb]];
            if (far(...p, ...q) > SAME) continue;
            const u = heading(lines[a], ea),
              v = heading(lines[b], eb),
              dot = u[0] * v[0] + u[1] * v[1];
            if (
              dot < Math.min(STRAIGHT, best?.dot ?? 0) &&
              !lines.some(
                (l, n) =>
                  n !== a &&
                  n !== b &&
                  onLine(l, ...p).off < SAME &&
                  [l[0], l[l.length - 1]].every((e) => far(...e, ...p) > SAME),
              )
            )
              best = { a, b, ea, eb, dot };
          }
    if (!best) return lines;
    const { a, b, ea, eb } = best,
      first = ea ? lines[a] : [...lines[a]].reverse(),
      second = eb ? [...lines[b]].reverse() : lines[b];
    lines[a] = [...first, ...second.slice(1)];
    lines.splice(b, 1);
  }
};
const paced = (line: readonly Spot[]): Tie[] => {
  const long = line.slice(1).reduce((s, p, k) => s + far(...p, ...line[k]), 0),
    n = Math.max(2, Math.round(long / PACE)),
    out: Tie[] = [];
  let k = 1,
    gone = 0;
  for (let q = 0; q <= n; q += 1) {
    const want = (long * q) / n;
    for (;;) {
      const l = far(...line[k], ...line[k - 1]);
      if (gone + l >= want - 1e-6 || k === line.length - 1) {
        const t = l ? Math.min(1, (want - gone) / l) : 0,
          x = line[k - 1][0] + (line[k][0] - line[k - 1][0]) * t,
          y = line[k - 1][1] + (line[k][1] - line[k - 1][1]) * t;
        out.push({ x, y, hx: x, hy: y });
        break;
      }
      gone += l;
      k += 1;
    }
  }
  return out;
};
/** Where a track ends on another one. Of two that end at one place, the longer one goes through. */
const jointsOf = (tracks: readonly Tie[][]): Joint[] => {
  const out: Joint[] = [],
    flat = tracks.map((t) => t.map(({ hx, hy }): Spot => [hx, hy]));
  tracks.forEach((t, own) => {
    for (const at of [0, t.length - 1]) {
      const { hx, hy } = t[at];
      let best: Joint | null = null,
        least = SAME;
      flat.forEach((line, on) => {
        if (on === own) return;
        const p = onLine(line, hx, hy),
          end = [line[0], line[line.length - 1]].some((e) => far(...e, hx, hy) < SAME);
        if (p.off < least && !(end && (line.length < t.length || (line.length === t.length && on > own)))) {
          least = p.off;
          best = { own, at, on, x: p.x, y: p.y };
        }
      });
      if (best) out.push(best);
    }
  });
  return out;
};
/** The tracks in order. A place moves no further than `MOST` metres from where the map has it. */
export const ordered = (map: readonly Spot[][]): { lines: Spot[][]; joints: { x: number; y: number }[] } => {
  const tracks = merged(map).map(paced),
    joints = jointsOf(tracks),
    many = tracks.length,
    pair = (a: number, b: number): number => a * many + b;
  /** The switches that let two tracks be near each other. */
  const shared = new Map<number, Joint[]>(),
    let2 = (a: number, b: number, j: Joint): void => {
      for (const k of [pair(a, b), pair(b, a)]) shared.set(k, [...(shared.get(k) ?? []), j]);
    };
  for (const j of joints) {
    let2(j.own, j.on, j);
    for (const o of joints)
      if (o !== j && far(o.x, o.y, j.x, j.y) < THROAT) {
        if (o.on === j.on && o.own !== j.own) let2(j.own, o.own, j);
        if (o.on === j.own && o.own !== j.on) let2(o.own, j.on, j);
      }
  }
  let cells = new Map<number, [track: number, k: number][]>();
  const cellOf = (i: number, j: number): number => (i + 1000) * 4000 + j + 1000,
    sort = (): void => {
      cells = new Map();
      tracks.forEach((t, n) => {
        for (let k = 1; k < t.length; k += 1) {
          const [a, b] = [t[k - 1], t[k]];
          for (
            let i = Math.floor((Math.min(a.x, b.x) - SEEN) / CELL);
            i <= Math.floor((Math.max(a.x, b.x) + SEEN) / CELL);
            i += 1
          )
            for (
              let j = Math.floor((Math.min(a.y, b.y) - SEEN) / CELL);
              j <= Math.floor((Math.max(a.y, b.y) + SEEN) / CELL);
              j += 1
            ) {
              const at = cellOf(i, j),
                had = cells.get(at);
              if (had) had.push([n, k]);
              else cells.set(at, [[n, k]]);
            }
        }
      });
    };
  /** For each other track near a place: how far to its left the place lies, and that way. The longer of two tracks gives way less. */
  const beside = (
    own: number,
    x: number,
    y: number,
  ): Map<number, { off: number; nx: number; ny: number; k: number; t: number }> => {
    const out = new Map<number, { off: number; nx: number; ny: number; k: number; t: number }>();
    for (const [n, k] of cells.get(cellOf(Math.floor(x / CELL), Math.floor(y / CELL))) ?? []) {
      if (n === own) continue;
      const a = tracks[n][k - 1],
        b = tracks[n][k],
        ex = b.x - a.x,
        ey = b.y - a.y,
        l = Math.hypot(ex, ey) || 1,
        t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey) / (l * l))),
        dx = x - a.x - ex * t,
        dy = y - a.y - ey * t,
        d = Math.hypot(dx, dy);
      if (d < SEEN && d < Math.abs(out.get(n)?.off ?? Infinity))
        out.set(n, { off: ex * dy - ey * dx < 0 ? -d : d, nx: -ey / l, ny: ex / l, k, t });
    }
    for (const [n, { k, t }] of out) if ((k === 1 && t === 0) || (k === tracks[n].length - 1 && t === 1)) out.delete(n); // past its end a track has no side
    return out;
  };
  sort();
  /** On which side of its neighbour a track stays: the side the map has it on over that stretch. Nought where it crosses. */
  const sides = tracks.map((t, own) => {
    const rows = t.map(({ x, y }) => beside(own, x, y)),
      out = t.map(() => new Map<number, number>());
    for (const n of new Set(rows.flatMap((r) => [...r.keys()])))
      for (let k = 0; k < t.length; k += 1) {
        if (!rows[k].has(n)) continue;
        let end = k;
        while (end + 1 < t.length && rows[end + 1].has(n)) end += 1;
        const offs = rows.slice(k, end + 1).map((r) => r.get(n)!.off),
          joined = shared.has(pair(own, n)),
          widest = offs.reduce((a, o) => (Math.abs(o) > Math.abs(a) ? o : a), 0),
          [first, last] = [offs[0], offs[offs.length - 1]],
          through = !joined && first * last < 0 && Math.min(Math.abs(first), Math.abs(last)) > GAP * 0.75;
        for (let q = k; q <= end; q += 1)
          out[q].set(n, through ? 0 : Math.sign(joined ? widest : offs.reduce((a, o) => a + o, 0)) || 1);
        k = end;
      }
    return out;
  });
  const bound = new Map(joints.map((j) => [pair(j.own, 0) * 100000 + j.at, j])),
    near = (own: number, n: number, x: number, y: number): number =>
      Math.min(...(shared.get(pair(own, n)) ?? []).map((j) => far(j.x, j.y, x, y)), Infinity);
  for (let round = 0; round < ROUNDS; round += 1) {
    if (round % 20 === 0) sort();
    const late = round > ROUNDS * 0.8 ? 0.35 : 1;
    tracks.forEach((t, own) => {
      for (let k = 1; k < t.length - 1; k += 1) {
        const p = t[k],
          [a, b] = [t[k - 1], t[k + 1]];
        p.x += SMOOTHS * late * ((a.x + b.x) / 2 - p.x) + HOLDS * late * (p.hx - p.x);
        p.y += SMOOTHS * late * ((a.y + b.y) / 2 - p.y) + HOLDS * late * (p.hy - p.y);
      }
      t.forEach((p, k) => {
        const j = bound.get(pair(own, 0) * 100000 + k);
        if (j) {
          const o = onLine(
            tracks[j.on].map(({ x, y }): Spot => [x, y]),
            p.x,
            p.y,
          );
          p.x = o.x;
          p.y = o.y;
          j.x = o.x;
          j.y = o.y;
          return;
        }
        const [a, b] = [t[Math.max(0, k - 1)], t[Math.min(t.length - 1, k + 1)]],
          l = far(a.x, a.y, b.x, b.y) || 1;
        for (const [n, { off, nx, ny, k: at, t: part }] of beside(own, p.x, p.y)) {
          const side = sides[own][k].get(n) ?? (Math.sign(off) || 1);
          if (!side || Math.abs(((b.x - a.x) * ny - (b.y - a.y) * nx) / l) < CROSSES) continue;
          const s = near(own, n, p.x, p.y),
            least = Math.min(GAP, (s * s) / (2 * EASY)),
            own0 = Math.min(
              ...joints.filter((q) => q.own === own && q.on === n).map((q) => far(q.x, q.y, p.x, p.y)),
              Infinity,
            ),
            most = own0 < REACH ? (own0 * own0) / (2 * TIGHT) : Infinity,
            want = Math.max(least, Math.min(most, off * side)),
            by = (want - off * side) * side;
          if (Math.abs(by) < 1e-3) continue;
          const [u, v] = [tracks[n][at - 1], tracks[n][at]],
            gives = PUSH * (tracks[n].length / (tracks[n].length + t.length)),
            takes = PUSH - gives;
          p.x += nx * by * gives;
          p.y += ny * by * gives;
          u.x -= nx * by * takes * (1 - part);
          u.y -= ny * by * takes * (1 - part);
          v.x -= nx * by * takes * part;
          v.y -= ny * by * takes * part;
        }
        const gone = far(p.x, p.y, p.hx, p.hy);
        if (gone > MOST) {
          p.x = p.hx + ((p.x - p.hx) * MOST) / gone;
          p.y = p.hy + ((p.y - p.hy) * MOST) / gone;
        }
      });
    });
  }
  return { lines: tracks.map((t) => t.map(({ x, y }): Spot => [x, y])), joints: joints.map(({ x, y }) => ({ x, y })) };
};
/** The nearest track that runs the same way as a line does at a place, up to `most` metres off. */
export const alongside = (tracks: readonly (readonly Spot[])[], most: number) => {
  const cells = new Map<string, readonly number[][]>();
  for (const t of tracks)
    for (let k = 1; k < t.length; k += 1) {
      const s = [...t[k - 1], ...t[k]];
      for (
        let i = Math.floor((Math.min(s[0], s[2]) - most) / CELL);
        i <= Math.floor((Math.max(s[0], s[2]) + most) / CELL);
        i += 1
      )
        for (
          let j = Math.floor((Math.min(s[1], s[3]) - most) / CELL);
          j <= Math.floor((Math.max(s[1], s[3]) + most) / CELL);
          j += 1
        )
          cells.set(`${i},${j}`, [...(cells.get(`${i},${j}`) ?? []), s]);
    }
  return (x: number, y: number, dx: number, dy: number): number =>
    (cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []).reduce((best, [ax, ay, bx, by]) => {
      const l = far(ax, ay, bx, by) || 1;
      return Math.abs((bx - ax) * dx + (by - ay) * dy) / l < SAMEWAY
        ? best
        : Math.min(
            best,
            onLine(
              [
                [ax, ay],
                [bx, by],
              ],
              x,
              y,
            ).off,
          );
    }, Infinity);
};
/** How long a street may share the ground of a track, which is where it crosses one at a slant, and how much room there is between the two. */
export const SLANT = 30;
const VERGE = 3.2;
const SAMEWAY = 0.87,
  MOVES = 11,
  TAPER = 4;
/** The streets of the map beside its tracks: one that lies along a track moves to the side with room, and where there is none, in a yard, it ends. What ended on it goes with it. */
export const aside = <S extends { line: number[] }>(
  streets: readonly S[],
  tracks: readonly (readonly Spot[])[],
  halfOf: (s: S) => number,
): S[] => {
  const near = alongside(tracks, MOVES * 2 + 6),
    pulls: { x: number; y: number; dx: number; dy: number }[] = [];
  const moved = streets.flatMap((street): S[] => {
    const old: Spot[] = street.line.flatMap((v, k) => (k % 2 ? [[street.line[k - 1], v] as Spot] : [])),
      need = halfOf(street) + VERGE,
      at = paced(old).map(({ x, y }, k, all) => {
        const [a, b] = [all[Math.max(0, k - 1)], all[Math.min(all.length - 1, k + 1)]],
          l = far(a.x, a.y, b.x, b.y) || 1;
        return { x, y, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l };
      });
    const shifted = ({ x, y, dx, dy }: (typeof at)[number], by: number): Spot => [x - dy * by, y + dx * by],
      clear = (p: (typeof at)[number], by: number): boolean => near(...shifted(p, by), p.dx, p.dy) >= need,
      on = at.map((p) => !clear(p, 0)),
      by = at.map(() => 0),
      out = at.map(() => false);
    for (let k = 0; k < at.length; k += 1) {
      if (!on[k]) continue;
      let end = k;
      while (on[end + 1]) end += 1;
      if ((end - k + 1) * PACE >= SLANT) {
        const ways = [-1, 1]
          .map((side) =>
            at.slice(k, end + 1).map((p) => {
              for (let d = 0.5; d <= MOVES; d += 0.5) if (clear(p, d * side)) return d * side;
              return Infinity;
            }),
          )
          .filter((w) => w.every(Number.isFinite))
          .sort((a, b) => Math.max(...a.map(Math.abs)) - Math.max(...b.map(Math.abs)));
        for (let q = k; q <= end; q += 1)
          if (ways.length) by[q] = ways[0][q - k];
          else out[q] = true;
      }
      k = end;
    }
    if (!by.some(Boolean) && !out.some(Boolean)) return [street];
    const round = (list: readonly number[], k: number): number[] => list.slice(Math.max(0, k - TAPER), k + TAPER + 1),
      most = by.map((_, k) => round(by, k).reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0)),
      soft = most.map((_, k) => {
        const r = round(most, k);
        return r.reduce((a, v) => a + v, 0) / r.length;
      }),
      line = at.map((p, k) => shifted(p, soft[k]));
    at.forEach((p, k) => {
      if (soft[k]) pulls.push({ x: p.x, y: p.y, dx: line[k][0] - p.x, dy: line[k][1] - p.y });
    });
    const parts: Spot[][] = [[]];
    line.forEach((p, k) => {
      if (out[k]) {
        if (parts[parts.length - 1].length) parts.push([]);
      } else parts[parts.length - 1].push(p);
    });
    return parts.filter((p) => p.length > 2).map((p) => ({ ...street, line: p.flat() }));
  });
  return moved.map((s) => {
    if (!streets.includes(s)) return s;
    const line = [...s.line];
    let same = true;
    for (const k of [0, line.length - 2]) {
      const p = pulls
        .filter((q) => far(q.x, q.y, line[k], line[k + 1]) < PACE)
        .sort((a, b) => far(a.x, a.y, line[k], line[k + 1]) - far(b.x, b.y, line[k], line[k + 1]))[0];
      if (p) {
        line[k] += p.dx;
        line[k + 1] += p.dy;
        same = false;
      }
    }
    return same ? s : { ...s, line };
  });
};
