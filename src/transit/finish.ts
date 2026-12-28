import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  float,
  Fn,
  If,
  mat3,
  mix,
  modelWorldMatrixInverse,
  normalGeometry,
  positionGeometry,
  positionView,
  referenceAttribute,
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
import { DoubleSide, type Texture, type Vector2 } from "three";
import type { Node } from "three/webgpu";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { aboutX, aboutY } from "../traffic/gear.ts";
import { cabin, toss } from "./cabin-view.ts";
import { livery } from "./livery.ts";

type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
type F = Node<"float">;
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
        toss(p.zy.mul(vec2(6, 60)).floor())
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
const blind = (map: Texture, cells: Vector2, dots: readonly [number, number], sign: V3, route: F): V3 => {
  const cell = vec2(route.mod(cells.x), route.div(cells.x).floor()),
    uv = vec2(sign.x.mul(mix(float(1), float(0.36), step(0.5, sign.z))), sign.y),
    dot = uv.mul(vec2(...dots)),
    at = dot
      .floor()
      .add(0.5)
      .div(vec2(...dots)),
    fine = smoothstep(0.25, 0.7, dot.x.fwidth().max(dot.y.fwidth())).oneMinus(),
    inside = mix(uv, at, fine).clamp(vec2(0.004, 0.02), vec2(0.996, 0.98)),
    on = texture(
      map,
      vec2(cell.x.add(inside.x).div(cells.x), cell.y.add(inside.y.oneMinus()).div(cells.y).oneMinus()),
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
  const rear = vec3(1, 0.03, 0.02)
      .mul(now.night.mul(0.3).add(lamp.x.mul(1.5)))
      .mul(step(0.95, kind)),
    front = vec3(1, 0.95, 0.86).mul(now.night.mul(2.6).add(0.35)).mul(tagged(kind, 191)),
    signal = vec3(1, 0.36, 0.02)
      .mul(2.2)
      .mul(step(0.5, now.time.mul(1.35).fract()))
      .mul(step(0.5, lamp.z.mul(x.greaterThan(0).select(float(1), float(-1)))))
      .mul(tagged(kind, 96));
  return rear.add(front).add(signal);
};

const seenThrough = (room: ReturnType<typeof cabin>, at: V3, eye: V3, self: Node<"vec2">, glass: Node<"vec2">) =>
  Fn(() => {
    const inside = vec4(0).toVar();
    If(glass.x.greaterThan(0.5), () => {
      const lit = now.night
          .mul(1.6)
          .clamp(0, 1)
          .max(mix(float(0.12), float(0.35), glass.y)),
        ray = at.sub(eye),
        view = room(at, ray.normalize(), lit, self).toVar();
      inside.assign(vec4(view.rgb.mul(mix(float(0.62), float(1), glass.y)), view.w.div(ray.length().max(0.001))));
    });
    return inside;
  })();
export const dress = (
  { map, cells, dots }: { map: Texture; cells: Vector2; dots: readonly [number, number] },
  span: readonly [number, number],
  bounds: readonly [number, number],
  entries: readonly [number, number],
): Surface => {
  const nose = span[0] < 5,
    room = cabin(vec2(...bounds), vec2(...entries), nose);
  return new Surface(
    "transit coachwork",
    () => {
      const part = attribute<"vec4">("_part", "vec4"),
        own = attribute<"vec4">("own", "vec4"),
        lamp = varying(attribute<"vec4">("lamp", "vec4")),
        self = attribute<"vec2">("coachSeed", "vec2"),
        ink = varying(attribute<"vec4">("color", "vec4")),
        kind = ink.a,
        at = varyingProperty("vec3", "coachAt"),
        eye = varying(
          Fn(() => {
            const matrix = referenceAttribute("instanceMatrix", "mat4") as unknown as Node<"mat4">,
              viewer = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
            return mat3(matrix)
              .transpose()
              .mul(viewer.sub(matrix.mul(vec4(0, 0, 0, 1)).xyz));
          })(),
        ),
        sign = varying(vec4(part.yzw, self.y)),
        seed = varying(self.x),
        glass = tagged(kind, 64),
        inner = tagged(kind, 80),
        board = tagged(kind, 32),
        body = tagged(kind, 128),
        window = glass.max(inner).mul(step(at.x.abs(), 1.32)),
        panel = step(at.x.abs(), 1.16)
          .mul(step(at.y, 1.3))
          .mul(step(at.z, span[0] - 0.6))
          .mul(step(span[1] + 0.6, at.z)),
        dirt = smoothstep(0.35, 1.1, at.y)
          .oneMinus()
          .mul(
            toss(at.zy.mul(vec2(3, 9)).floor())
              .mul(0.5)
              .add(0.5),
          ),
        trim = mix(ink.rgb, oldPaint(ink.rgb, at), lowerRoof.mul(tagged(kind, 0))),
        skin = mix(
          trim,
          mix(livery(at, vec2(...span)), vec3(0.06, 0.062, 0.066), panel).mul(dirt.mul(-0.16).add(1)),
          body,
        ),
        letters = blind(map, cells, dots, sign.xyz, lamp.y).mul(board),
        lamps = headlights(kind, lamp, at.x),
        interior = seenThrough(room, at, eye, vec2(seed, sign.w), vec2(window, inner)).toVar(),
        clip = cameraProjectionMatrix.mul(vec4(0, 0, positionView.z.mul(interior.w.add(1)), 1));
      return {
        look: "coachwork",
        tone: ink.rgb,
        pixel: mix(mix(skin, vec3(0.012), window), vec3(0.006), board),
        rough: mix(mix(mix(float(0.62), float(0.32), body), float(0.35), board), float(0.05), glass),
        shine: body.max(glass),
        glow: interior.rgb.add(letters).add(lamps),
        depth: clip.z.div(clip.w).clamp(0, 1),
        hole: step(toss(screenCoordinate.xy.floor()), lamp.w).max(step(0.99, lamp.w)),
        shape: () => {
          const posed = shell(part, own, positionGeometry, normalGeometry);
          at.assign(posed.at);
          return posed;
        },
      };
    },
    DoubleSide,
  );
};
