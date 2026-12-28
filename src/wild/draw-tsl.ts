import type * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraViewMatrix,
  float,
  Fn,
  If,
  int,
  ivec2,
  mix,
  normalView,
  positionGeometry,
  positionView,
  smoothstep,
  textureLoad,
  uniformArray,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Placed } from "../draw/blocks/surface.ts";
import { lamps } from "../placed/lamps.ts";
import { ROWS } from "./loft.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const hearths = uniformArray(lamps.value, "vec4");

const turned = (x: F, y: F, angle: F): V2 => {
  const c = angle.cos(),
    s = angle.sin();
  return vec2(x.mul(c).sub(y.mul(s)), x.mul(s).add(y.mul(c)));
};
const curled = (from: V2, way: F, longs: V3, turns: V3, s: F): V3 => {
  const ls = [longs.x, longs.y, longs.z],
    ts = [turns.x, turns.y, turns.z];
  let p = vec3(from.x, from.y, way),
    left = s;
  for (let k = 0; k < 3; k += 1) {
    const l = left.min(ls[k]),
      t = ts[k].mul(l).div(ls[k]),
      a = p.z,
      straight = vec2(a.cos(), a.sin()).mul(l),
      bent = vec2(a.add(t).sin().sub(a.sin()), a.cos().sub(a.add(t).cos())).mul(l.div(t)),
      m = t.abs().lessThan(0.0001).select(straight, bent);
    p = vec3(p.x.add(m.x), p.y.add(m.y), a.add(t));
    left = left.sub(l);
  }
  return p;
};
const walkLegs = (one: {
  id: F;
  cellAt: (k: F, row: number) => V4;
  a: V4;
  o: V4;
  hip: V4;
  gait: V4;
  p: V3;
  n: V3;
  tips: F;
  beast: Node<"bool">;
  open: F;
  sit: F;
}): void => {
  const { id, cellAt, a, o, hip, gait, p, n, tips, beast, open, sit } = one,
    d = cellAt(id, 3),
    e = cellAt(id, 4),
    beat = gait.x.add(d.w),
    step = gait.y.mul(0.3).mul(beat.cos().max(0)),
    lift = e.w.greaterThan(0.5).select(tips.sin().mul(e.x.sub(hip.x)).mul(sit.oneMinus()), float(0)),
    tuckedBeast = e.w.greaterThan(0.5).select(step.sub(lift.div(e.y)), sit.mul(o.w).div(hip.y).max(step)),
    tucked = beast.select(tuckedBeast, sit.max(step)),
    g = gait.y
      .mul(0.5)
      .mul(beat.sin())
      .sub(open.mul(open).mul(1.45))
      .add(beast.and(e.w.greaterThan(0.5)).select(sit.mul(0.9), float(0))),
    q = d.xy.sub(e.xy).mul(vec2(1, float(1).sub(tucked))),
    f = a.xy.sub(d.xy),
    turnedQ = turned(q.x, q.y, g),
    turnedF = turned(f.x, f.y, g.mul(open.max(beast.select(float(0.4), float(0))))),
    turnedN = turned(n.x, n.y, g);
  p.assign(vec3(e.x.add(turnedQ.x).add(turnedF.x), e.y.add(turnedQ.y).add(turnedF.y), p.z));
  If(beast.not(), () => {
    p.x.assign(e.x.add(p.x.sub(e.x).mul(sit.oneMinus())));
  });
  n.assign(vec3(turnedN.x, turnedN.y, n.z));
  p.y.addAssign(lift);
  const mixed = mix(vec2(p.x, p.y), a.xy, a.w);
  p.x.assign(mixed.x);
  p.y.assign(mixed.y);
  tips.mulAssign(mix(e.w.mul(sit), float(1), a.w));
};
const shapeOf = (one: {
  spot: V4;
  neck: V4;
  gait: V4;
  wing: V4;
  who: V4;
  id: F;
  cellAt: (k: F, row: number) => V4;
  cells: number;
}): (() => Placed) => {
  const { spot, neck, gait, wing, who, id, cellAt, cells } = one;
  return (): Placed => {
    const a = cellAt(id, 0),
      b = cellAt(id, 1),
      c = cellAt(id, 2),
      o = cellAt(float(cells), 0),
      longs = cellAt(float(cells), 1),
      hip = cellAt(float(cells), 2),
      joint = cellAt(float(cells), 3),
      beast = hip.z.greaterThan(0.5),
      open = beast.select(float(0), wing.x),
      sit = gait.z,
      p = a.xyz.toVar(),
      n = b.xyz.toVar(),
      tips = gait.w.toVar();
    If(b.w.greaterThan(3.5), () => {
      const from = cellAt(float(cells), 4),
        far = cellAt(float(cells + 1), 0),
        m = curled(from.xy, from.z, far.xyz, wing.xyz, a.w),
        rp = turned(p.x, p.y, m.z),
        rn = turned(n.x, n.y, m.z);
      p.assign(vec3(rp.x.add(m.x), rp.y.add(m.y), p.z));
      n.assign(vec3(rn.x, rn.y, n.z));
    })
      .ElseIf(b.w.greaterThan(2.5), () => {
        const d = cellAt(id, 3),
          e = cellAt(id, 4),
          swing = c.z.mul(open).mul(
            wing.z
              .mul(wing.y.sub(c.w.mul(0.9)).sin())
              .mul(c.w.mul(0.6).add(0.4))
              .add(0.1),
          ),
          q = turned(p.z.sub(c.z.mul(joint.z)), p.y.sub(joint.y), swing),
          m = turned(n.z, n.y, swing);
        p.assign(mix(p, d.xyz, open) as unknown as V3);
        n.assign(mix(n, e.xyz, open) as unknown as V3);
        p.assign(vec3(p.x, q.y.add(joint.y), q.x.add(c.z.mul(joint.z))));
        n.assign(vec3(n.x, m.y, m.x));
      })
      .ElseIf(b.w.greaterThan(1.5), () => {
        walkLegs({ id, cellAt, a, o, hip, gait, p, n, tips, beast, open, sit });
      })
      .ElseIf(b.w.greaterThan(0.5), () => {
        const m = curled(o.xy, o.z, longs.xyz, neck.xyz, a.w),
          rp = turned(p.x, p.y, m.z),
          rn = turned(n.x, n.y, m.z);
        p.assign(vec3(rp.x.add(m.x), rp.y.add(m.y), p.z));
        n.assign(vec3(rn.x, rn.y, n.z));
        const g = neck.w.mul(a.w.div(longs.x.add(longs.y)).min(1)),
          q = turned(p.x.sub(o.x), p.z, g),
          k = turned(n.x, n.z, g);
        p.assign(vec3(q.x.add(o.x), p.y, q.y));
        n.assign(vec3(k.x, n.y, k.y));
      });
    {
      const q = turned(p.x.sub(hip.x), p.y.sub(hip.y), tips),
        rn = turned(n.x, n.y, tips);
      p.assign(vec3(q.x.add(hip.x), q.y.add(hip.y), p.z));
      n.assign(vec3(rn.x, rn.y, n.z));
    }
    If(beast.not().and(b.w.lessThan(1.5).or(b.w.greaterThan(2.5))), () => {
      const g = wing.w.add(gait.y.mul(gait.x.sin()).mul(0.07)),
        q = turned(p.z, p.y.sub(hip.y), g),
        rn = turned(n.z, n.y, g);
      p.assign(vec3(p.x, q.y.add(hip.y), q.x));
      n.assign(vec3(n.x, rn.y, rn.x));
    });
    p.y.assign(p.y.sub(sit.mul(o.w)));
    p.assign(p.mul(who.z));
    If(beast.and(wing.w.notEqual(0)), () => {
      const rp = turned(p.x, p.y, wing.w),
        rn = turned(n.x, n.y, wing.w);
      p.assign(vec3(rp.x, rp.y, p.z));
      n.assign(vec3(rn.x, rn.y, n.z));
    });
    const f = vec2(spot.w.cos(), spot.w.sin());
    return {
      at: spot.xyz.add(vec3(p.x.mul(f.x).add(p.z.mul(f.y)), p.y, p.z.mul(f.x).sub(p.x.mul(f.y)))),
      up: vec3(n.x.mul(f.x).add(n.z.mul(f.y)), n.y, n.z.mul(f.x).sub(n.x.mul(f.y))),
    };
  };
};
export const moved = (forms: THREE.Texture, cells: number) => {
  const spot = attribute<"vec4">("at", "vec4"),
    neck = attribute<"vec4">("neck", "vec4"),
    gait = attribute<"vec4">("gait", "vec4"),
    wing = attribute<"vec4">("wing", "vec4"),
    who = attribute<"vec4">("who", "vec4"),
    id = positionGeometry.x,
    cellAt = (k: F, row: number): V4 =>
      textureLoad(forms, ivec2(int(k.add(0.5)), int(who.x.mul(ROWS).add(row).add(0.5)))) as unknown as V4,
    coat = varying(vec3(cellAt(id, 2).xy, who.y)) as unknown as V3,
    tint = varying(who.w) as unknown as F,
    shape = shapeOf({ spot, neck, gait, wing, who, id, cellAt, cells });

  return { coat, tint, shape };
};
export const lit = (coat: V3): V3 =>
  Fn(() => {
    const sum = vec3(0).toVar();
    for (const k of lamps.value.keys()) {
      const lamp = hearths.element(k) as unknown as V4,
        d = cameraViewMatrix.mul(vec4(lamp.xyz, 1)).xyz.sub(positionView),
        q = d.dot(d),
        facing = normalView.dot(d).div(q.add(0.0001).sqrt()).max(0);
      sum.addAssign(
        vec3(1, 0.66, 0.36).mul(
          lamp.w,
          facing.mul(0.65).add(0.35),
          smoothstep(16, 64, q).oneMinus().div(q.mul(0.4).add(1)),
        ),
      );
    }
    return coat.mul(sum);
  })();
