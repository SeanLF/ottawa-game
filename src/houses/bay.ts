import { type Hole, reveal, pierced, window, outline } from "./opening.ts";
import type { Face } from "./shape.ts";
import { box, dim, dyed, flat, type Frame, pane, rect, type Sink, type Tone } from "./sink.ts";

export type Bay = NonNullable<Face["bays"]>[number];
interface Level {
  v0: number;
  v1: number;
}
const DEEP = 0.12,
  LIP = 0.1,
  roll = (a: number, b: number) => {
    const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
/** The wall between two points of the plan, each given as metres along the front and out of it. */
const facet = (f: Frame, [pu, pd]: readonly [number, number], [qu, qd]: readonly [number, number]): Frame => {
  const long = Math.hypot(qu - pu, qd - pd),
    x = (u: number, d: number) => f.ax + f.dx * u + f.dy * d,
    y = (u: number, d: number) => f.ay + f.dy * u - f.dx * d;
  return {
    ...f,
    ax: x(pu, pd),
    ay: y(pu, pd),
    dx: (x(qu, qd) - x(pu, pd)) / long,
    dy: (y(qu, qd) - y(pu, pd)) / long,
    long,
  };
};
/** A bay window: three walls that stand out of the front over the storeys `from` to `to`, 0 being the ground floor. */
export const bay = (
  s: Sink,
  f: Frame,
  b: Bay,
  [u0, u1]: readonly [number, number],
  levels: readonly Level[],
  ground: number,
  tones: { wall: Tone; made: Face["wall"]["made"]; trim: Tone; frame: Tone; roof: Tone },
  seed: number,
  fine: boolean,
) => {
  const mine = levels.slice(b.from, b.to + 1),
    wide = Math.min(b.wide, (u1 - u0) * 0.8),
    mid = Math.min(u1 - wide / 2 - 0.1, Math.max(u0 + wide / 2 + 0.1, u0 + (u1 - u0) * b.at)),
    a = mid - wide / 2,
    z = mid + wide / 2,
    c = Math.min(b.out * b.cut, wide * 0.3);
  if (!mine.length || wide < 1.2) return;
  const wall = b.wall ? dyed(b.wall, b.made ?? tones.made) : tones.wall,
    trim = b.trim ? dyed(b.trim, "plaster") : tones.trim,
    plan = [
      [a, 0],
      [a + c, b.out],
      [z - c, b.out],
      [z, 0],
    ] as const,
    walls = [0, 1, 2].map((k) => facet(f, plan[k], plan[k + 1])),
    low = b.from ? mine[0].v0 : ground - 0.6,
    top = mine[mine.length - 1].v1;
  walls.forEach((w, side) => {
    const lights = side === 1 ? b.lights : 1;
    if (!b.from) rect(s, w, 0, w.long, low, mine[0].v0, 0, wall);
    mine.forEach(({ v0, v1 }, level) => {
      const tall = v1 - v0,
        share = side === 1 ? 0.8 : b.cut > 0.3 ? 0.64 : 0,
        all = w.long * share,
        gap = lights > 1 ? 0.12 : 0,
        one = (all - gap * (lights - 1)) / lights,
        from = (w.long - all) / 2;
      const holes: Hole[] =
        one > 0.25
          ? Array.from({ length: lights }, (_, k) => ({
              u0: from + k * (one + gap),
              u1: from + k * (one + gap) + one,
              v0: v0 + tall * b.up,
              v1: v0 + tall * Math.min(0.96, b.up + b.h),
              shape: "flat",
            }))
          : [];
      if (!fine) {
        rect(s, w, 0, w.long, v0, v1, 0, wall);
        for (const h of holes) pane(s, w, outline(h), 0.02, -1, roll(seed + side, level), h.v0);
        return;
      }
      pierced(s, w, [0, w.long, v0, v1], holes, wall);
      holes.forEach((h, k) => {
        reveal(s, w, h, DEEP, trim);
        window(s, w, h, DEEP, b.bars, tones.frame, roll(seed + side * 3.1 + k, level));
      });
      if (holes.length) box(s, w, from - 0.08, w.long - from + 0.08, holes[0].v0 - 0.12, holes[0].v0, 0, 0.07, trim);
      if (level) box(s, w, 0, w.long, v0 - 0.08, v0 + 0.08, 0, 0.05, trim);
    });
    box(s, w, -0.03, w.long + 0.03, top - 0.26, top - 0.1, 0, 0.06, trim);
    box(s, w, -0.06, w.long + 0.06, top - 0.1, top + 0.02, 0, LIP + 0.04, trim);
  });
  const o = b.out + LIP,
    l = a + c * 0.8,
    r = z - c * 0.8,
    high = top + { flat: 0.04, hip: 0.75, gable: 1.35 }[b.top],
    v = top + 0.02;
  if (b.top === "gable") {
    flat(
      s,
      f,
      [
        [l, v, o],
        [r, v, o],
        [mid, high, o],
      ],
      wall,
    );
    flat(
      s,
      f,
      [
        [r + 0.12, v, o + 0.12],
        [r + 0.12, v, 0],
        [mid, high + 0.1, 0],
        [mid, high + 0.1, o + 0.12],
      ],
      tones.roof,
      true,
    );
    flat(
      s,
      f,
      [
        [l - 0.12, v, 0],
        [l - 0.12, v, o + 0.12],
        [mid, high + 0.1, o + 0.12],
        [mid, high + 0.1, 0],
      ],
      tones.roof,
      true,
    );
  }
  const lift = b.top === "hip" ? high : v + 0.02,
    into = b.top === "hip" ? 0.4 : 0,
    roof = b.top === "flat" ? trim : tones.roof;
  flat(
    s,
    f,
    [
      [l, v, o],
      [r, v, o],
      [r - into, lift, 0.01],
      [l + into, lift, 0.01],
    ],
    roof,
    true,
  );
  flat(
    s,
    f,
    [
      [a - LIP, v, 0],
      [l, v, o],
      [l + into, lift, 0.01],
    ],
    roof,
    true,
  );
  flat(
    s,
    f,
    [
      [r, v, o],
      [z + LIP, v, 0],
      [r - into, lift, 0.01],
    ],
    roof,
    true,
  );
  if (!b.from) return;
  const under = low - Math.min(0.7, b.out * 0.8),
    shade = dim(wall, 0.7);
  flat(
    s,
    f,
    [
      [a + c, low, b.out],
      [a + c + 0.2, under, 0.01],
      [z - c - 0.2, under, 0.01],
      [z - c, low, b.out],
    ],
    shade,
  );
  flat(
    s,
    f,
    [
      [a, low, 0],
      [a + c + 0.2, under, 0.01],
      [a + c, low, b.out],
    ],
    shade,
  );
  flat(
    s,
    f,
    [
      [z - c, low, b.out],
      [z - c - 0.2, under, 0.01],
      [z, low, 0],
    ],
    shade,
  );
};
