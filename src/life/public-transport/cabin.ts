import * as THREE from "three";
import { uni } from "../../base/core/runtime-globals.ts";
import { box, join, paint, rod } from "../../base/drawing/shape.ts";
import { dry } from "../../place/nature/winter/precipitation.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import type { Section } from "./coach.ts";
import { type Block, type Ends, INSIDE, JOINT, LID, lining, NOSE, type Paint } from "./coach-interior.ts";
import { CAB, FLOOR, polesOf, TOP } from "./seats.ts";

const dyed = (g: THREE.BufferGeometry, tone: Paint): THREE.BufferGeometry => {
  const up = g.getAttribute("normal"),
    made = paint(g, new THREE.Color(tone[0], tone[1], tone[2])),
    colour = made.getAttribute("color");
  for (let k = 0; k < up.count; k += 1) {
    const lit = 0.78 + 0.22 * Math.abs(up.getY(k)) - 0.14 * Math.abs(up.getZ(k));
    colour.setXYZ(k, tone[0] * lit, tone[1] * lit, tone[2] * lit);
  }
  made.deleteAttribute("uv");
  return made;
};
const built = (blocks: Block[], more: THREE.BufferGeometry[] = []): THREE.BufferGeometry =>
  join([
    ...blocks.map(({ from, to, paint, leans }) => {
      const g = box([to[0] - from[0], to[1] - from[1], to[2] - from[2]], {
        at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
      });
      if (leans) g.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, -leans, 1, leans * TOP, 0, 0, 0, 1));
      return dyed(g, paint);
    }),
    ...more,
  ]);
const OUTSIDE = dry.value.clone();
export const cabins = (scene: THREE.Scene) => {
  const made = new Map<string, { group: THREE.Group; right: THREE.Mesh; left: THREE.Mesh; unit: THREE.Matrix4 }>(),
    paint = new THREE.MeshBasicMaterial({ vertexColors: true }),
    size = new THREE.Matrix4(),
    day = new THREE.Color(0.44, 0.44, 0.44),
    lamps = new THREE.Color(0.8, 0.76, 0.66);
  let shown: THREE.Group | null = null,
    asked = false;
  const make = (section: Section, ends: Ends) => {
    const { room, ...leaves } = lining(section, ends),
      [ahead, behind] = section.room,
      bars = polesOf(section).map(([x, z]) =>
        dyed(rod(0.0176, 0.0176, LID - FLOOR, { at: [x, (LID + FLOOR) / 2, z], sides: 8 }), [0.62, 0.42, 0.04]),
      );
    if (ends.nose)
      bars.push(
        dyed(
          new THREE.TorusGeometry(0.217, 0.015, 6, 24)
            .rotateX(Math.PI / 2 - Math.asin(0.5))
            .translate(CAB.wheel[0], CAB.wheel[1], CAB.wheel[2]),
          [0.022, 0.022, 0.022],
        ),
      );
    const group = new THREE.Group(),
      right = new THREE.Mesh(built(leaves.right), paint),
      left = new THREE.Mesh(leaves.left.length ? built(leaves.left) : new THREE.BufferGeometry(), paint),
      high = (LID - FLOOR) / 2,
      long = (ahead + NOSE - behind) / 2 + JOINT;
    group.add(new THREE.Mesh(built(room, bars), paint), right, left);
    group.matrixAutoUpdate = false;
    group.visible = false;
    scene.add(group);
    const one = {
      group,
      right,
      left,
      unit: new THREE.Matrix4()
        .makeScale(1 / INSIDE, 1 / high, 1 / long)
        .multiply(new THREE.Matrix4().makeTranslation(0, -(LID + FLOOR) / 2, -(ahead + NOSE + behind) / 2)),
    };
    made.set(section.id, one);
    return one;
  };
  return {
    show: (section: Section, ends: Ends, place: THREE.Matrix4, door: number, dark: boolean): void => {
      if (!offered.within) return;
      const { group, right, left, unit } = made.get(section.id) ?? make(section, ends),
        lit = dark ? 1 : THREE.MathUtils.clamp(uni.uNight.value * 1.6, 0.35, 1);
      if (shown && shown !== group) shown.visible = false;
      shown = group;
      asked = group.visible = true;
      group.matrix.copy(place);
      right.visible = door < 0.5;
      left.visible = door > -0.5;
      paint.color
        .copy(day)
        .multiplyScalar(dark ? 0.05 : 1 - 0.95 * uni.uNight.value)
        .lerp(lamps, lit);
      if (dark) dry.value.makeScale(0, 0, 0);
      else dry.value.multiplyMatrices(unit, size.copy(place).invert());
    },
    step: (): void => {
      if (!asked && shown) {
        shown.visible = false;
        shown = null;
        dry.value.copy(OUTSIDE);
      }
      asked = false;
    },
  };
};
export type Cabins = ReturnType<typeof cabins>;
