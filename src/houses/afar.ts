import { along, holes, type Stand, storeys } from "./front.ts";
import type { Face } from "./shape.ts";
import { dyed, flat, type Frame, named, pane, rect, type Sink, type Tone } from "./sink.ts";

const SHOP = 3.05,
  PROUD = 0.06;
const roof = (s: Sink, f: Frame, u0: number, u1: number, high: number, low: number, out: number, tone: Tone) =>
  flat(
    s,
    f,
    [
      [u0, low, out],
      [u1, low, out],
      [u1, high, 0],
      [u0, high, 0],
    ],
    tone,
    true,
  );
/** One face of a house as it looks from more than about 250 metres: its walls, one pane for each bay, and flat pieces for what stands out by half a metre. No reveals, sills, bays or cornices with a profile. */
export const afar = (s: Sink, f: Frame, face: Face, at: Stand) => {
  const { u0, u1, ground: g, seed } = at,
    wall = dyed(face.wall.tone, face.wall.made),
    under = at.top - (face.cornice?.rise ?? 0),
    tall = Math.min(face.ground.tall, under - g),
    first = g + tall,
    cap = face.cornice?.tall ?? 0;
  const plan = storeys(face, first, Math.max(first, under - cap - face.top)),
    base = face.ground.wall ? dyed(face.ground.wall, face.wall.made) : wall,
    each = plan.some(({ rule }) => rule.wall) ? plan : [];
  rect(s, f, u0, u1, g - 2.5, first, 0, base);
  if (!each.length) rect(s, f, u0, u1, first, at.top, 0, wall);
  else {
    for (const { rule, v0, v1 } of each)
      rect(s, f, u0, u1, v0, v1, 0, rule.wall ? dyed(rule.wall, face.wall.made) : wall);
    rect(s, f, u0, u1, each[each.length - 1].v1, at.top, 0, wall);
  }
  plan.forEach(({ rule, v0, v1 }, level) => {
    const n = Math.max(1, Math.round((u1 - u0) / (rule.each ?? face.each))),
      bay = (u1 - u0) / n;
    for (let k = 0; k < n; k += 1) {
      const open = holes(rule, u0 + k * bay, u0 + (k + 1) * bay, v0, v1),
        [a, b] = [open[0], open[open.length - 1]];
      if (!a || !b) continue;
      pane(
        s,
        f,
        [
          [a.u0, a.v0],
          [b.u1, a.v0],
          [b.u1, a.v1],
          [a.u0, a.v1],
        ],
        PROUD,
        -1,
        Math.abs(Math.sin(seed + k * 7.1 + level * 3.3)),
        a.v0,
      );
      if (rule.awning) roof(s, f, a.u0, b.u1, a.v1 + 0.1, a.v1 - 0.5, 0.7, dyed(rule.awning, "cloth"));
    }
  });
  let u = u0;
  if (tall > 0)
    for (const { unit, wide } of along(face.ground.units, u1 - u0, face.each)) {
      const a = u,
        b = (u += wide),
        shop = unit.kind === "shop",
        high = g + Math.min(SHOP, tall - 0.6);
      if (unit.kind === "wall") continue;
      const w = shop ? wide * 0.88 : wide * 0.6,
        m = (a + b) / 2,
        room = at.rooms.find((r) => m >= r.from && m <= r.to)?.code ?? at.room,
        low = shop ? g + (face.aged ? 0.67 : 0.48) : unit.kind === "window" ? g + tall * 0.24 : g + 0.05;
      if (unit.kind === "gate")
        rect(
          s,
          f,
          m - w / 2,
          m + w / 2,
          g,
          unit.tall ? g + unit.tall : high,
          PROUD,
          dyed(unit.tone ?? face.frame, "boards"),
        );
      else
        pane(
          s,
          f,
          [
            [m - w / 2, low],
            [m + w / 2, low],
            [m + w / 2, high],
            [m - w / 2, high],
          ],
          PROUD,
          room,
          seed,
          g,
        );
      const sign = unit.sign ?? face.ground.sign,
        over = g + Math.min(tall - 0.05, SHOP + 0.86),
        board = sign ? dyed(sign, "boards") : null;
      if (board) rect(s, f, a, b, high + 0.02, over, 0.1, board);
      if (shop) named(s, f, a + 0.3, b - 0.3, high + 0.04, over - 0.12, 0.1, board);
      if (unit.awning) roof(s, f, a, b, high, high - 0.72, 1.2, dyed(unit.awning, "cloth"));
    }
  if (face.cornice) {
    const { deep, tone } = face.cornice,
      trim = dyed(tone ?? face.trim, "plaster"),
      a = u0 - (at.corners[0] ? deep : 0),
      b = u1 + (at.corners[1] ? deep : 0);
    rect(s, f, a, b, under - cap * 0.38, under, deep, trim);
    flat(
      s,
      f,
      [
        [a, under, deep],
        [b, under, deep],
        [b, under, 0],
        [a, under, 0],
      ],
      trim,
    );
  }
  if (face.porch) {
    const p = face.porch,
      storey = plan.length ? plan[0].v1 - plan[0].v0 : 3,
      v = p.posts ? first + (p.up - 1) * storey + 0.1 : g + 3.05;
    roof(
      s,
      f,
      u0 + (u1 - u0) * p.span[0],
      u0 + (u1 - u0) * p.span[1],
      v + p.deep * 0.32,
      v,
      p.deep + 0.2,
      dyed(p.roof, "metal"),
    );
  }
};
