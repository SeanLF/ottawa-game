import { float, Fn, If, Loop, mix, smoothstep, step, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import { now } from "../draw/blocks/now.ts";
import { AISLE, BACK, CAB, CLEAR, DEEP, FLOOR, PITCH, POLES, SEATS, TOP, WALL, WIDE } from "./seats.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const nearest = (v: V3): F => v.x.min(v.y).min(v.z);
const furthest = (v: V3): F => v.x.max(v.y).max(v.z);
const seatMid = (SEATS[0] + SEATS[1]) / 2,
  between = (SEATS[1] - SEATS[0]) / 2;
export const toss = (p: V2): F => {
  const q = p.xyx.mul(0.1031).fract();
  const extra = q.dot(q.yzx.add(33.33)),
    v = q.add(extra);
  return v.x.add(v.y).mul(v.z).fract();
};
const seatColour = (y: F) => mix(vec3(0.05, 0.09, 0.17), vec3(0.03, 0.05, 0.1), step(BACK - 0.12, y));
const seated = (row: F, x: F, room: V2, doors: V2, nose: boolean) => {
  const z = row.mul(PITCH).add(DEEP / 2),
    side = x.abs();
  return side
    .greaterThan(AISLE)
    .and(side.lessThan(WALL))
    .and(
      side
        .sub(seatMid)
        .abs()
        .sub(between)
        .abs()
        .lessThan(WIDE / 2),
    )
    .and(z.greaterThan(room.y.add(0.15 + DEEP / 2)))
    .and(z.lessThan(room.x.sub(nose ? CAB.back : 0.35)))
    .and(z.sub(doors.x).abs().min(z.sub(doors.y).abs()).greaterThan(CLEAR));
};

const passenger = ({ d, g, h, row, self, t, c }: { d: V3; g: F; h: V3; row: F; self: V2; t: F; c: V3 }) => {
  const col = h.x.sign().mul(h.x.abs().greaterThan(seatMid).select(float(2), float(1))),
    x = h.x.abs().sub(col.abs().greaterThan(1.5).select(float(SEATS[1]), float(SEATS[0]))),
    who = toss(vec2(row.add(31), col.add(7)).add(self.x.mul(13))),
    face = vec2(x, h.y.sub(1.62).mul(0.82)).div(0.105),
    body = vec2(x.div(0.215), h.y.sub(1.16).div(0.36));
  If(who.lessThan(self.y), () => {
    If(face.dot(face).lessThan(1), () => {
      t.assign(g);
      c.assign(
        h.y
          .greaterThan(1.66)
          .or(d.z.greaterThan(0))
          .select(
            mix(vec3(0.035, 0.025, 0.02), vec3(0.22, 0.14, 0.07), toss(vec2(who, 3)).mul(0.8)),
            mix(vec3(0.16, 0.09, 0.06), vec3(0.52, 0.36, 0.28), toss(vec2(who, 9))),
          ),
      );
    }).ElseIf(
      body
        .dot(body)
        .lessThan(1)
        .and(d.z.lessThan(0).or(h.y.greaterThan(BACK))),
      () => {
        t.assign(t.min(g));
        c.assign(
          mix(vec3(0.62, 0.74, 1), vec3(1, 0.74, 0.52), toss(vec2(who, 2)))
            .mul(toss(vec2(who, 1)).pow(2).mul(0.2).add(0.03))
            .add(vec3(0.2, 0, 0.01).mul(step(0.9, toss(vec2(who, 4))))),
        );
      },
    );
  });
};

const seating = ({
  p,
  d,
  t,
  c,
  room,
  doors,
  self,
  nose,
}: {
  p: V3;
  d: V3;
  t: F;
  c: V3;
  room: V2;
  doors: V2;
  self: V2;
  nose: boolean;
}) => {
  const hits = (g: F) => g.greaterThan(0).and(g.lessThan(t));
  const g = float(TOP).sub(p.y).div(d.y).toVar(),
    h = p.add(d.mul(g)).toVar();
  If(
    hits(g)
      .and(h.z.mod(PITCH).lessThan(DEEP))
      .and(seated(h.z.div(PITCH).floor(), h.x, room, doors, nose)),
    () => {
      t.assign(g);
      c.assign(seatColour(h.y).mul(d.y.lessThan(0).select(float(1.15), float(0.4))));
    },
  );
  const way = d.z.sign(),
    first = p.z.div(PITCH).floor(),
    lean = vec3(d.xy, d.z.add(d.y.mul(0.14))).toVar();
  Loop(8, ({ i }) => {
    const row = first.add(way.mul(float(i))).toVar(),
      z = row.mul(PITCH).toVar();
    g.assign(z.add(DEEP).sub(p.z).div(d.z));
    h.assign(p.add(d.mul(g)));
    If(
      hits(g)
        .and(h.y.greaterThan(TOP - 0.1))
        .and(h.y.lessThan(TOP))
        .and(seated(row, h.x, room, doors, nose)),
      () => {
        t.assign(g);
        c.assign(seatColour(h.y).mul(0.8));
      },
    );
    Loop(2, ({ i: side }) => {
      const s = float(side).mul(2).sub(1),
        x = s.mul(0.7),
        width = (WALL - AISLE) / 2;
      If(seated(row, s.mul(SEATS[0]), room, doors, nose), () => {
        const lo = vec3(x.sub(width), TOP - 0.1, z.sub(0.12)),
          hi = vec3(x.add(width), BACK, z),
          o = vec3(p.xy, p.z.add(p.y.sub(TOP).mul(0.14))),
          a = lo.sub(o).div(lean),
          b = hi.sub(o).div(lean),
          face = a.min(b).toVar();
        g.assign(furthest(face));
        If(hits(g).and(g.lessThan(nearest(a.max(b)))), () => {
          t.assign(g);
          h.assign(p.add(d.mul(g)));
          const edge = step(h.x.abs().sub(0.7).abs(), 0.012).mul(-0.7).add(1);
          c.assign(seatColour(h.y).mul(g.equal(face.z).select(edge, g.equal(face.y).select(float(1.3), float(0.7)))));
        });
      });
    });
    If(self.y.greaterThanEqual(0), () => {
      g.assign(
        z
          .add(TOP * 0.14)
          .sub(p.z)
          .sub(p.y.mul(0.14))
          .div(lean.z),
      );
      h.assign(p.add(d.mul(g)));
      If(
        g
          .greaterThanEqual(0)
          .and(g.lessThanEqual(t.add(0.02)))
          .and(seated(row, h.x, room, doors, nose)),
        () => passenger({ d, g, h, row, self, t, c }),
      );
    });
  });
};

const cockpit = (p: V3, d: V3, t: F, c: V3, real: Node<"bool">) => {
  const g = float(0).toVar(),
    h = vec3(0).toVar();
  const at = (distance: F, hits: () => Node<"bool">, colour: () => V3) => {
    g.assign(distance);
    h.assign(p.add(d.mul(g)));
    If(g.greaterThan(0).and(g.lessThan(t)).and(hits()), () => {
      t.assign(g);
      c.assign(colour());
    });
  };
  const z = (v: number) => float(v).sub(p.z).div(d.z),
    y = (v: number) => float(v).sub(p.y).div(d.y);
  const x = h.x.sub(CAB.x).abs();
  at(
    z(CAB.wall),
    () => h.x.greaterThan(0.22).and(h.y.lessThan(1.52)),
    () => vec3(0.13, 0.135, 0.14),
  );
  at(
    float(CAB.z - 0.21 + 0.14 * CAB.y)
      .sub(p.z)
      .sub(p.y.mul(0.14))
      .div(d.z.add(d.y.mul(0.14))),
    () =>
      h.y
        .greaterThan(0.9)
        .and(h.y.lessThan(1.6))
        .and(x.lessThan(smoothstep(1.45, 1.6, h.y).mul(-0.05).add(0.23)))
        .or(h.y.greaterThan(1.64).and(h.y.lessThan(1.84)).and(x.lessThan(0.125)))
        .or(h.y.greaterThan(1.55).and(h.y.lessThan(1.7)).and(x.sub(0.06).abs().lessThan(0.008))),
    () => vec3(0.045, 0.047, 0.052),
  );
  at(
    y(CAB.y),
    () => x.lessThan(0.23).and(h.z.sub(CAB.z).abs().lessThan(0.21)),
    () => vec3(0.055, 0.057, 0.062),
  );
  at(
    y(1.08),
    () => h.z.greaterThan(2.13),
    () => vec3(0.05, 0.052, 0.056),
  );
  at(
    z(2.13),
    () => h.y.lessThan(1.08),
    () => vec3(0.04, 0.042, 0.046),
  );
  const cab = vec3(CAB.wheel[0], CAB.wheel[1], CAB.wheel[2]),
    tilt = vec3(0, 0.866, -0.5),
    r = h.distance(cab);
  at(
    cab.sub(p).dot(tilt).div(d.dot(tilt)),
    () =>
      r
        .sub(0.217)
        .abs()
        .lessThan(0.015)
        .or(r.lessThan(0.05))
        .or(r.lessThan(0.217).and(x.lessThan(0.016).and(h.z.lessThan(cab.z)).or(h.z.sub(cab.z).abs().lessThan(0.014)))),
    () => vec3(0.022),
  );
  If(real.not(), () => {
    const face = vec2(h.x.sub(CAB.x), h.y.sub(1.77).mul(0.82)).div(0.105),
      body = vec2(x.div(0.22), h.y.sub(1.3).div(0.36));
    at(
      z(CAB.z),
      () => face.dot(face).min(body.dot(body)).lessThan(1),
      () =>
        face
          .dot(face)
          .lessThan(1)
          .select(
            h.y
              .greaterThan(1.81)
              .or(d.z.greaterThan(0))
              .select(vec3(0.06, 0.04, 0.03), vec3(0.4, 0.27, 0.2)),
            vec3(0.02, 0.028, 0.05),
          ),
    );
  });
};

export const cabin = (room: V2, doors: V2, nose: boolean) =>
  Fn(([at, ray, lit, self]: [V3, V3, F, V2]) => {
    const d = ray
        .add(vec3(ray.x.equal(0).toFloat(), ray.y.equal(0).toFloat(), ray.z.equal(0).toFloat()).mul(1e-4))
        .toVar(),
      lo = vec3(-1.2, FLOOR, room.y),
      hi = vec3(1.2, 2.62, room.x.add(0.35)),
      side = step(vec3(0), d),
      gate = mix(hi, lo, side).sub(at).div(d),
      into = furthest(gate).clamp(0, 0.5).toVar(),
      p = at.add(d.mul(into)).clamp(lo.add(0.002), hi.sub(0.002)).toVar(),
      t3 = mix(lo, hi, side).sub(p).div(d).toVar(),
      t = nearest(t3).toVar(),
      e = p.add(d.mul(t)).toVar(),
      c = vec3(0.24, 0.25, 0.26).toVar(),
      light = lit.toVar();
    If(t.equal(t3.y), () => {
      const strip = step(0.5, e.x.abs()).mul(step(e.x.abs(), 0.72));
      c.assign(
        d.y.greaterThan(0).select(mix(vec3(0.46), vec3(1.7, 1.62, 1.45), strip.mul(light)), vec3(0.075, 0.08, 0.09)),
      );
    }).ElseIf(t.equal(t3.x), () => {
      const pane = step(1.1, e.y)
        .mul(step(e.y, 2.36))
        .mul(step(0.06, e.z.div(1.42).fract().sub(0.5).abs().mul(1.42)));
      c.assign(mix(vec3(0.36, 0.37, 0.38), mix(vec3(0.62, 0.68, 0.72), vec3(0.012, 0.016, 0.024), now.night), pane));
    });
    seating({ p, d, t, c, room, doors, self, nose });
    Loop(4, ({ i }) => {
      const z = i.lessThan(2).select(doors.x, doors.y).sub(CLEAR),
        pole = vec2(i.mod(2).equal(0).select(float(-POLES), float(POLES)), z),
        o = p.xz.sub(pole),
        a = d.xz.dot(d.xz),
        b = o.dot(d.xz),
        q = b.mul(b).sub(a.mul(o.dot(o).sub(0.00031))),
        g = b.negate().sub(q.max(0).sqrt()).div(a);
      If(q.greaterThanEqual(0).and(g.greaterThan(0)).and(g.lessThan(t)), () => {
        t.assign(g);
        c.assign(vec3(0.62, 0.42, 0.04));
      });
    });
    if (nose) {
      cockpit(p, d, t, c, self.y.lessThan(0));
      light.mulAssign(
        smoothstep(-0.2, 1.3, p.z.max(p.z.add(d.z.mul(t))))
          .mul(-0.72)
          .add(1),
      );
    }
    return vec4(c.mul(mix(vec3(now.night.oneMinus().mul(0.42).add(0.02)), vec3(0.8, 0.76, 0.66), light)), into.add(t));
  });
