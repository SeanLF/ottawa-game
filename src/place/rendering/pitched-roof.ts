import { abs, float, fwidth, max, mix, normalWorldGeometry, positionWorld, smoothstep, vec2, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import { sineNode } from "../../base/core/hash-noise.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const PAN = 0.55,
  SHEET = 2.6,
  COURSE = 0.28,
  PATINA = vec3(0.23, 0.33, 0.27);
export const line = (at: F, half: number): F => {
  const soft = max(fwidth(at), 0.0001),
    off = abs(at.fract().sub(0.5)).sub(0.5).abs(),
    seen = smoothstep(0.7, 0.25, soft);
  return smoothstep(soft.add(half), float(half * 0.4), off).mul(seen);
};
const shadeOf = (cell: F): F => sineNode(cell.floor().mul(12.9898));
export const pitched = (tone: V3, forced = false): { colour: V3; roof: F; copper: F } => {
  const n = normalWorldGeometry,
    roof = smoothstep(0.07, 0.13, n.y).mul(smoothstep(0.93, 0.98, n.y).oneMinus()),
    side = vec2(n.z, n.x.negate()).div(max(n.xz.length(), 0.05)),
    along = positionWorld.xz.dot(side),
    down = positionWorld.y.div(max(n.xz.length(), 0.25)),
    pan = along.div(PAN),
    sheet = down.div(SHEET).add(shadeOf(pan)),
    green = smoothstep(1.06, 1.16, tone.g.div(max(tone.r, 0.001))),
    copper = forced ? float(1) : green,
    dulled = mix(tone.mul(0.85), mix(tone.mul(0.72), PATINA, 0.5), green),
    metal = dulled
      .mul(shadeOf(pan).sub(0.5).mul(0.16).add(1))
      .mul(
        shadeOf(sheet.add(pan.floor().mul(7)))
          .sub(0.5)
          .mul(0.12)
          .add(1),
      )
      .mul(line(pan, 0.05).mul(0.38).oneMinus())
      .mul(line(sheet, 0.012).mul(0.22).oneMinus()),
    course = down.div(COURSE),
    tab = along.div(0.33).add(course.floor().mul(0.5)),
    shingle = tone
      .mul(
        shadeOf(tab.floor().add(course.floor().mul(31)))
          .sub(0.5)
          .mul(0.24)
          .add(1),
      )
      .mul(line(course, 0.07).mul(0.35).oneMinus());
  return { colour: mix(shingle, metal, copper), roof, copper };
};
