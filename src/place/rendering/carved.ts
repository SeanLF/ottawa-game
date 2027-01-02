import { Break, bool, Fn, If, Loop, positionWorld, uniformArray, vec2 } from "three/tsl";
import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { arches, DEPTH, type Four, places, ROOM, sizes } from "../../base/contracts/cuts.ts";

type V4 = Node<"vec4">;
const row = (all: readonly Four[]) => uniformArray(all as unknown as THREE.Vector4[], "vec4"),
  [where, size, curve] = [row(places), row(sizes), row(arches)];
export const carved = <M extends THREE.NodeMaterial>(m: M): M => {
  m.maskNode = Fn(() => {
    const whole = bool(true).toVar();
    Loop(ROOM, ({ i: k }) => {
      const at = where.element(k) as unknown as V4,
        { x: half, y: low, z: high, w: open } = size.element(k) as unknown as V4,
        arc = curve.element(k) as unknown as V4,
        off = vec2(positionWorld.x, positionWorld.z.negate()).sub(at.xy),
        out = off.dot(at.zw),
        side = off.x.mul(at.w).sub(off.y.mul(at.z)).abs();
      const delta = vec2(side.add(arc.x), positionWorld.y.sub(arc.y).max(0));
      If(open.lessThan(0.5), () => {
        Break();
      });
      If(
        side
          .lessThan(half)
          .and(arc.w.lessThan(0.5).or(delta.dot(delta).lessThan(arc.z)))
          .and(positionWorld.y.greaterThan(low))
          .and(positionWorld.y.lessThan(high))
          .and(out.greaterThan(-DEPTH.behind))
          .and(out.lessThan(DEPTH.before)),
        () => {
          whole.assign(false);
          Break();
        },
      );
    });
    return whole;
  })() as never;
  return m;
};
