import type { Node } from "three/webgpu";
import { Fn, If, cameraPosition, float, mix, positionWorld, step, vec3 } from "three/tsl";
import { now } from "./now.ts";
import { INSIDE, LID, NOSE, SILL, HEAD } from "../../transit/lining.ts";
import { DEEP, FLOOR, PITCH, TOP } from "../../transit/seats.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;

export const cabinWindow = ({
  at,
  ahead,
  room,
  window,
  riders,
  inner,
}: {
  at: V3;
  ahead: V3;
  room: readonly [number, number];
  window: F;
  riders: V2;
  inner: F;
}): V3 =>
  Fn(() => {
    const out = vec3(0).toVar();
    If(window.greaterThan(0.5).and(riders.y.greaterThanEqual(0)), () => {
      const left = vec3(ahead.z, 0, ahead.x.negate()).normalize(),
        up = ahead.cross(left).normalize(),
        world = positionWorld.sub(cameraPosition).normalize(),
        d = vec3(world.dot(left), world.dot(up), world.dot(ahead)).add(vec3(1e-5)),
        lo = vec3(-INSIDE, FLOOR, room[1]),
        hi = vec3(INSIDE, LID, room[0] + NOSE),
        p = at.clamp(lo.add(vec3(0.002)), hi.sub(vec3(0.002))),
        t3 = mix(lo, hi, step(0, d)).sub(p).div(d),
        t = t3.x.min(t3.y).min(t3.z).toVar(),
        colour = vec3(0.24, 0.25, 0.26).toVar(),
        night = now.night,
        lit = night
          .mul(1.6)
          .clamp(0, 1)
          .max(inner.mul(0.35).add(inner.oneMinus().mul(0.12)))
          .mul(step(0.001, night)),
        e = p.add(d.mul(t));
      If(t.equal(t3.y), () => {
        const strip = step(0.5, e.x.abs()).mul(step(e.x.abs(), 0.72));
        colour.assign(
          d.y.greaterThan(0).select(mix(vec3(0.46), vec3(1.7, 1.62, 1.45), strip.mul(lit)), vec3(0.075, 0.08, 0.09)),
        );
      }).ElseIf(t.equal(t3.x), () => {
        const pane = step(SILL, e.y)
          .mul(step(e.y, HEAD))
          .mul(step(0.06, e.z.div(1.42).fract().sub(0.5).abs().mul(1.42)));
        colour.assign(
          mix(vec3(0.36, 0.37, 0.38), mix(vec3(0.012, 0.016, 0.024), vec3(0.62, 0.68, 0.72), night.oneMinus()), pane),
        );
      });
      const g = float(TOP).sub(p.y).div(d.y),
        h = p.add(d.mul(g)),
        seated = step(0.26, h.x.abs())
          .mul(step(h.x.abs(), INSIDE))
          .mul(step(h.z.div(PITCH).fract().mul(PITCH), DEEP));
      If(g.greaterThan(0).and(g.lessThan(t)).and(seated.greaterThan(0.5)), () => {
        t.assign(g);
        colour.assign(vec3(0.05, 0.09, 0.17).mul(d.y.lessThan(0).select(float(1.15), float(0.4))));
      });
      colour.assign(colour.mul(vec3(0.8, 0.76, 0.66).mul(lit)));
      out.assign(colour);
    });
    return out;
  })() as unknown as V3;
