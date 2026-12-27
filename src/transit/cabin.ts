import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core/core";
import { offered } from "../seats/places.ts";
import { dry } from "../winter/snowfall";
import type { Section } from "./coach";
import { type Block, type Ends, INSIDE, JOINT, LID, lining, NOSE, type Paint } from "./lining.ts";
import { CAB, FLOOR, polesOf, TOP } from "./seats.ts";

const dyed = (g: THREE.BufferGeometry, paint: Paint): THREE.BufferGeometry => {
  const up = g.getAttribute("normal"),
    out = new Float32Array(up.count * 3);
  for (let k = 0; k < up.count; k += 1) {
    const lit = 0.78 + 0.22 * Math.abs(up.getY(k)) - 0.14 * Math.abs(up.getZ(k));
    out.set(
      paint.map((c) => c * lit),
      k * 3,
    );
  }
  g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  g.deleteAttribute("uv");
  return g;
};
const built = (blocks: Block[], more: THREE.BufferGeometry[] = []): THREE.BufferGeometry =>
  mergeGeometries([
    ...blocks.map(({ from, to, paint, leans }) => {
      const g = new THREE.BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2]).translate(
        (from[0] + to[0]) / 2,
        (from[1] + to[1]) / 2,
        (from[2] + to[2]) / 2,
      );
      if (leans) g.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, -leans, 1, leans * TOP, 0, 0, 0, 1));
      return dyed(g, paint);
    }),
    ...more,
  ]);
const OUTSIDE = dry.value.clone();
/** The one cabin that he sits in, drawn only while he looks out of it, and nothing falls in there. */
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
        dyed(
          new THREE.CylinderGeometry(0.0176, 0.0176, LID - FLOOR, 8).translate(x, (LID + FLOOR) / 2, z),
          [0.62, 0.42, 0.04],
        ),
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
    /** After everything has been shown in this frame. */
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
