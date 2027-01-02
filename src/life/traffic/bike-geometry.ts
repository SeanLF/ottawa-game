import { Fn, float, If, mix, rotate, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import type { Placed } from "../../base/drawing/shader-nodes/surface-material.ts";
import frame from "../people/bake-bikes.json" with { type: "json" };

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const axis = (frame.headAngle * Math.PI) / 180,
  seat = (frame.seatAngle * Math.PI) / 180;
export const unlit = (state: number, dark: boolean): number => (dark ? -1 - state : state);
export const aboutX = (p: V3, angle: F): V3 => vec3(p.x, rotate(p.yz, angle));
export const aboutY = (p: V3, angle: F): V3 => {
  const turn = rotate(p.zx, angle);
  return vec3(turn.y, p.y, turn.x);
};
const aboutHead = (p: V3, a: F): V3 => {
  const d = vec3(0, Math.sin(axis), -Math.cos(axis)),
    c = a.cos();
  return p
    .mul(c)
    .add(d.cross(p).mul(a.sin()))
    .add(d.mul(d.dot(p)).mul(c.oneMinus()));
};
const beltAt = Fn(([along, reach, radius]: [F, F, F]) => {
  const run = reach.mul(2),
    arc = radius.mul(Math.PI),
    d = along.mod(run.add(arc).mul(2)).toVar();
  const at = vec3(0, d.sub(reach), 0).toVar();
  If(d.greaterThanEqual(run), () => {
    d.subAssign(run);
    const a = d.div(radius);
    at.assign(vec3(radius.mul(a.cos().oneMinus()), reach.add(a.sin().mul(radius)), a.negate()));
    If(d.greaterThanEqual(arc), () => {
      d.subAssign(arc);
      at.assign(vec3(radius.mul(2), reach.sub(d), Math.PI));
      If(d.greaterThanEqual(run), () => {
        d.subAssign(run);
        const a = d.div(radius);
        at.assign(vec3(radius.mul(a.cos().add(1)), reach.negate().sub(a.sin().mul(radius)), float(Math.PI).sub(a)));
      });
    });
  });
  return at;
});
export const geared = (rest: Placed, gear: V4, own: V4, radius: F): Placed => {
  const code = gear.x.add(0.5).floor(),
    at = rest.at.toVar(),
    up = rest.up.toVar();
  const pose = (spin: (p: V3) => V3, pin: V3, to = pin) => {
    at.assign(spin(at.sub(pin)).add(to));
    up.assign(spin(up));
  };
  If(code.greaterThan(39.5), () => {
    const all = own.z.add(2).div(4).floor(),
      gone = all.div(128).floor().div(127),
      open = all.mod(128).div(127),
      pin = vec3(0, gear.yz);
    If(code.lessThan(40.5).and(gone.greaterThan(0.99)), () => {
      at.assign(pin);
    }).Else(() => {
      If(code.lessThan(40.5), () => {
        at.assign(mix(at, vec3(at.x, mix(pin.yz, at.yz, 0.3)), gone));
      });
      pose((p) => aboutX(p, gear.w.mul(open)), pin);
    });
  })
    .ElseIf(code.greaterThan(8.5), () => {
      const belt = code.mod(2).greaterThan(0.5).select(own.y, own.z);
      const snowSpin = (a: F) => pose((p) => aboutY(aboutX(aboutY(p, gear.y.negate()), a), gear.y), vec3(0, gear.zw));
      If(code.lessThan(10.5), () => {
        const was = beltAt(gear.y, gear.z, gear.w).toVar(),
          now = beltAt(gear.y.sub(belt), gear.z, gear.w).toVar(),
          pin = (v: V3) => vec3(0, v.x.add(0.01), v.y.add(gear.x).sub(code));
        pose((p) => aboutX(p, now.z.sub(was.z)), pin(was), pin(now));
      })
        .ElseIf(code.lessThan(12.5), () => {
          pose((p) => aboutX(p, belt.div(gear.w)), vec3(0, gear.yz));
        })
        .ElseIf(code.lessThan(13.5), () => snowSpin(own.z))
        .ElseIf(code.greaterThan(17.5), () => {
          const pin = vec3(0, 0, gear.w),
            reach = at.z.sub(gear.y).div(gear.z.sub(gear.y)).clamp(0, 1);
          at.assign(
            own.w.greaterThan(0.02).select(vec3(0, 1, gear.y), mix(at, aboutY(at.sub(pin), own.z).add(pin), reach)),
          );
        })
        .ElseIf(code.greaterThan(16.5), () => {
          pose((p) => aboutY(aboutX(p, gear.z.mul(own.w)), own.z), vec3(0, gear.y, gear.w));
        })
        .ElseIf(code.greaterThan(15.5), () => snowSpin(own.y.mul(2.4)))
        .ElseIf(code.greaterThan(14.5), () => {
          pose(
            (p) =>
              aboutY(
                p,
                own.w
                  .div(2000)
                  .floor()
                  .mul(Math.PI / 100),
              ),
            vec3(0, 0, gear.w),
          );
        })
        .Else(() => {
          const lift = own.w.mod(2000).div(10).floor().mul(0.01);
          pose((p) => aboutX(p, gear.y.mul(lift).negate()), vec3(0, gear.zw));
        });
    })
    .ElseIf(code.greaterThan(0.5), () => {
      const wound = own.w.lessThan(-0.5).select(own.w.negate().sub(1), own.w),
        crank = wound.mod(10),
        raise = wound.div(10).floor().mul(0.01),
        roll = own.y.div(radius.greaterThan(0).select(radius, gear.z.max(0.1))),
        pin = gear.yzw;
      If(code.lessThan(2.5), () => {
        const turn = own.z.sub(own.z.add(2).div(4).floor().mul(4)).mul(code.greaterThan(1.5).toFloat());
        pose((p) => aboutY(aboutX(p, roll), turn), pin);
      })
        .ElseIf(code.lessThan(3.5), () => pose((p) => aboutX(p, crank), pin))
        .ElseIf(code.lessThan(5.5), () => {
          const arm = vec3(0, code.lessThan(4.5).select(float(frame.crank), float(-frame.crank)), 0);
          at.addAssign(aboutX(arm, crank).sub(arm));
        })
        .ElseIf(code.lessThan(7.5), () => {
          If(code.greaterThan(6.5), () => pose((p) => aboutX(p, roll), pin));
          pose((p) => aboutHead(p, own.z), pin.sub(vec3(0, Math.cos(axis) * frame.rake, Math.sin(axis) * frame.rake)));
        })
        .Else(() => {
          at.addAssign(vec3(0, Math.sin(seat), -Math.cos(seat)).mul(raise));
        });
    });
  return { at, up };
};
