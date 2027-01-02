import { type BufferGeometry, DoubleSide, InstancedMesh, type Texture, Vector2 } from "three";
import {
  attribute,
  float,
  If,
  mix,
  normalGeometry,
  positionGeometry,
  screenCoordinate,
  smoothstep,
  step,
  texture,
  uniform,
  varying,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { hashNode } from "../../base/core/hash-noise.ts";
import { holder } from "../../base/core/placeholder-texture.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { eachObject } from "../../base/drawing/shader-nodes/per-object-uniform.ts";
import { Surface } from "../../base/drawing/shader-nodes/surface-material.ts";
import { aboutX, aboutY } from "../traffic/bike-geometry.ts";
import { AMBER_MARK, BRAKE, LAMP_MARK } from "../traffic/lamp-roles.ts";
import { cabinWindow } from "./cabin-window.ts";
import { DOTS } from "./destination-signs.ts";
import { livery } from "./livery.ts";

type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
type F = Node<"float">;
export interface Coachwork {
  map: Texture;
  cells: Vector2;
  span: Vector2;
  room: Vector2;
}
const each = eachObject<Coachwork>("coach"),
  NO_SIGNS = holder(0, 0, 0, 255);
export const leaf = { value: 0 };
const lowerRoof = uniform(0).onRenderUpdate(() => leaf.value);
const tagged = (kind: F, mark: number) => step(kind.sub(mark / 255).abs(), 0.03);
const oldPaint = (c: V3, p: V3) => {
  const trim = c.r.greaterThan(0.3).and(c.g.lessThan(0.1)),
    white = c.r.min(c.g).min(c.b).greaterThanEqual(0.55),
    slat = p.y.div(0.124),
    cell = p.xz.mul(vec2(1.6, 1)).fract(),
    wood = mix(vec3(0.26, 0.105, 0.032), vec3(0.37, 0.165, 0.058), slat.floor().mul(0.37).fract())
      .mul(
        hashNode(p.zy.mul(vec2(6, 60)).floor())
          .mul(0.3)
          .add(0.82),
      )
      .mul(step(slat.fract(), 0.1).mul(-0.6).add(1)),
    roof = mix(vec3(0.01, 0.022, 0.055), vec3(0.16, 0.18, 0.2), step(cell.x, 0.04).add(step(cell.y, 0.03))),
    roofSide = p.x
      .abs()
      .lessThan(0.84)
      .select(roof, vec3(0.05, 0.11, 0.03)),
    ivory = p.y.lessThan(1.12).select(wood, p.y.greaterThan(3.34).select(roofSide, c.mul(vec3(1, 0.93, 0.78))));
  return trim.select(
    mix(vec3(0.01, 0.085, 0.055), vec3(0.62, 0.27, 0.035), step(1.317, p.x.abs())),
    white.select(ivory, c),
  );
};
const blind = (sign: V3, route: F): V3 => {
  const cells = each(uniform(new Vector2(1, 1)), (own) => own.cells),
    cell = vec2(route.mod(cells.x), route.div(cells.x).floor()),
    uv = vec2(sign.x.mul(mix(float(1), float(0.36), step(0.5, sign.z))), sign.y),
    dot = uv.mul(vec2(...DOTS)),
    at = dot
      .floor()
      .add(0.5)
      .div(vec2(...DOTS)),
    fine = smoothstep(0.25, 0.7, dot.x.fwidth().max(dot.y.fwidth())).oneMinus(),
    inside = mix(uv, at, fine).clamp(vec2(0.004, 0.02), vec2(0.996, 0.98)),
    on = each(
      texture(
        NO_SIGNS,
        vec2(cell.x.add(inside.x).div(cells.x), cell.y.add(inside.y.oneMinus()).div(cells.y).oneMinus()),
      ),
      (own) => own.map,
    ).r,
    circle = smoothstep(0.3, 0.46, dot.fract().sub(0.5).length()).oneMinus();
  return vec3(1, 0.46, 0.05)
    .mul(mix(on, step(0.42, on), fine))
    .mul(mix(float(0.72), circle, fine))
    .mul(mix(float(1.5), float(1.15), now.night));
};
const shell = (part: V4, own: V4, at: V3, up: V3) => {
  const code = part.x.add(0.5).floor(),
    p = at.toVar(),
    n = up.toVar();
  If(code.greaterThan(0.5).and(code.lessThan(2.5)), () => {
    const pin = part.wyz,
      turn = own.y.mul(code.greaterThan(1.5).toFloat());
    p.assign(aboutY(aboutX(p.sub(pin), own.x), turn).add(pin));
    n.assign(aboutY(aboutX(n, own.x), turn));
  })
    .ElseIf(code.greaterThan(2.5).and(code.lessThan(3.5)), () => {
      const side = p.x.lessThan(0).select(float(1), float(-1)),
        wide = own.z.mul(side).max(0);
      p.addAssign(
        vec3(side.mul(-0.07).mul(smoothstep(0, 0.25, wide)), 0, part.y.mul(part.z).mul(smoothstep(0.1, 1, wide))),
      );
    })
    .Else(() => {
      p.y.assign(mix(p.y, p.y.min(3.66), lowerRoof));
      If(code.greaterThan(4.5), () => {
        p.assign(aboutY(p, own.w.mul(part.y)));
        n.assign(aboutY(n, own.w.mul(part.y)));
      });
    });
  return { at: p, up: n };
};

const headlights = (kind: F, lamp: V4, x: F): V3 => {
  const rear = vec3(1, 0.012, 0.008)
      .mul(now.night.mul(0.7).add(lamp.x.mul(0.9)))
      .mul(step(BRAKE, kind)),
    front = vec3(1, 0.95, 0.86).mul(now.night.mul(2.6).add(0.35)).mul(tagged(kind, LAMP_MARK)),
    signal = vec3(1, 0.36, 0.02)
      .mul(2.2)
      .mul(step(0.5, now.time.mul(1.35).fract()))
      .mul(step(0.5, lamp.z.mul(x.greaterThan(0).select(float(1), float(-1)))))
      .mul(tagged(kind, AMBER_MARK));
  return rear.add(front).add(signal);
};

const coachwork = (): Surface => {
  const surface = new Surface(
    "transit coachwork",
    () => {
      const part = attribute<"vec4">("_part", "vec4"),
        own = attribute<"vec4">("own", "vec4"),
        lamp = varying(attribute<"vec4">("lamp", "vec4")),
        riders = attribute<"vec2">("riders", "vec2"),
        facing = attribute<"vec3">("ahead", "vec3"),
        ink = varying(attribute<"vec4">("color", "vec4")),
        kind = ink.a,
        span = each(uniform(new Vector2()), (own) => own.span),
        room = each(uniform(new Vector2()), (own) => own.room),
        at = varyingProperty("vec3", "coachAt"),
        up = varyingProperty("vec3", "coachUp"),
        sign = varying(vec4(part.yzw, riders.y)),
        glass = tagged(kind, 64),
        inner = tagged(kind, 80),
        board = tagged(kind, 32),
        body = tagged(kind, 128),
        window = glass.max(inner).mul(step(at.x.abs(), 1.32)),
        panel = step(at.x.abs(), 1.16)
          .mul(step(at.y, 1.3))
          .mul(step(at.z, span.x.sub(0.6)))
          .mul(step(span.y.add(0.6), at.z)),
        trim = mix(ink.rgb, oldPaint(ink.rgb, at), lowerRoof.mul(tagged(kind, 0))),
        skin = mix(trim, mix(livery(at, span), vec3(0.06, 0.062, 0.066), panel), body),
        letters = blind(sign.xyz, lamp.y).mul(board),
        lamps = headlights(kind, lamp, at.x),
        roomGlow = cabinWindow({ at, ahead: facing, room, window, inner });
      return {
        look: "coachwork",
        tone: ink.rgb,
        pixel: mix(mix(skin, vec3(0.012), window), vec3(0.006), board),
        rough: mix(mix(mix(float(0.62), float(0.32), body), float(0.35), board), float(0.05), glass),
        shine: body.max(glass),
        panel: { at, up },
        glow: letters.add(lamps).add(roomGlow),
        hole: step(hashNode(screenCoordinate.xy.floor()), lamp.w)
          .max(step(0.99, lamp.w))
          .mul(mix(float(1), float(0.38), window)),
        shape: () => {
          const posed = shell(part, own, positionGeometry, normalGeometry);
          at.assign(posed.at);
          up.assign(posed.up);
          return posed;
        },
      };
    },
    DoubleSide,
  );
  surface.transparent = true;
  return surface;
};
const shared = coachwork();
export const coachMesh = (shape: BufferGeometry, own: Coachwork, most: number): InstancedMesh => {
  const mesh = new InstancedMesh(shape, shared, most);
  mesh.userData.coach = own;
  return mesh;
};
