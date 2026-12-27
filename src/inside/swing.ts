import * as THREE from "three";
import sizes from "./doors.json";
import { type Blueprint, placed } from "./blueprint";
import type { Leaves } from "./house";
import { type Lanes, openOf, outOf, spotOf } from "./lanes";
import type { Segment } from "./plan";
import type { Opening } from "./portal";
import { Shell, type Tint } from "./shell";
import { plates } from "./signs";
import { uni } from "../core/core.ts";

const WOOD: Tint = [0.2, 0.09, 0.033],
  BRASS: Tint = [0.75, 0.52, 0.2],
  BRONZE: Tint = [0.15, 0.085, 0.034],
  OUT = 0.05,
  WIDE = 1.9,
  SQUARE = 1.45,
  PEOPLE = 1.8,
  MORE = 3,
  PROUD = 0.16;
interface Doorway extends Pick<Blueprint, "approach" | "at" | "facing" | "street"> {
  gates?: readonly Pick<Blueprint["gates"][number], "leaves">[];
  door: Pick<Blueprint["door"], "case" | "leaves">;
  tall?: number;
  tint?: Tint;
  sheet?: number;
  wake?: number;
  glass?: readonly Opening[];
}
export const swings =
  (
    outdoors: THREE.Scene,
    hall: THREE.Object3D,
    {
      door: { case: frame, leaves: first },
      gates: others = [],
      approach,
      tall,
      tint: own1 = WOOD,
      sheet,
      wake = sizes.wake,
      glass: panes = [],
      ...site
    }: Doorway,
  ) =>
  (gates: Lanes): Leaves => {
    const own = new THREE.Group(),
      day = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      bright = new Shell(),
      wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }),
      glass = new THREE.MeshStandardMaterial({
        color: 0xdfeaea,
        transparent: true,
        opacity: 0.16,
        roughness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    const kinds = [first, ...others.map((g) => g.leaves ?? first)],
      back = new Map<object, THREE.Object3D>(),
      street = new THREE.Group(),
      steady = new Shell();
    const lamps = gates.all.map(({ door, high }) => {
      const lamp = new THREE.PointLight(sizes.lamp.colour, 0, sizes.lamp.reach, 2),
        [x, y] = spotOf(door, 0, sizes.front + sizes.lamp.out);
      lamp.position.set(x, door.street + (tall ?? high) + sizes.lamp.over, -y);
      own.add(lamp);
      return lamp;
    });
    const all = gates.all.map((l, nth) => {
      const { door } = l,
        high = tall ?? l.high,
        open = openOf(door),
        made = kinds[nth] ?? first,
        round = made === "revolving",
        solid = made === "bronze" || made === "wood",
        body = made === "bronze" ? BRONZE : own1;
      (solid ? bright : steady).wall(
        [
          ...spotOf(door, -(sheet ?? open), sizes.front + 0.02),
          ...spotOf(door, sheet ?? open, sizes.front + 0.02),
        ] as Segment,
        door.street,
        door.street + l.high,
        [1, 1, 1],
        false,
      );
      const within = new THREE.Group();
      if (solid) {
        back.set(l, within);
        street.add(within);
      }
      const leaves = [-1, 1].map((side) => {
        const hinge = new THREE.Group(),
          s = new Shell(),
          pane = new Shell(),
          long = open - 0.01,
          line = (a: number, b: number): Segment => [-side * a, 0, -side * b, 0],
          [x, y] = spotOf(door, side * open, sizes.front + OUT);
        if (solid) {
          s.box(line(0, long), 0, high, 0.08, body);
          const rows = Math.max(3, Math.round(high / 1.5)),
            tall = (high - 0.2) / rows;
          for (let k = 0; k < rows; k += 1)
            for (const q of [0.06, 0.53]) {
              s.box(
                line(long * q, long * (q + 0.41)),
                0.14 + tall * k,
                0.04 + tall * (k + 1),
                0.12,
                body.map((v) => v * 1.35) as Tint,
              );
              s.box(line(long * (q + 0.07), long * (q + 0.34)), 0.3 + tall * k, tall * (k + 1) - 0.12, 0.15, body);
            }
          for (const face of [-0.1, 0.1])
            s.box([-side * (long - 0.12), face, -side * (long - 0.085), face], 0.8, 1.7, 0.035, BRASS);
          for (const z of [0.88, 1.58]) s.box(line(long - 0.115, long - 0.09), z, z + 0.04, 0.2, BRASS);
        } else
          for (const [a, b, low, top] of [
            [0, 0.14, 0, high],
            [long - 0.14, long, 0, high],
            [0.14, long - 0.14, 0, 0.5],
            [0.14, long - 0.14, high - 0.2, high],
          ])
            s.box(line(a, b), low, top, 0.05, body);
        if (!solid) {
          s.box(line(long - 0.09, long - 0.05), 0.85, 1.3, 0.12, BRASS);
          pane.wall(line(0.14, long - 0.14), 0.5, high - 0.2, [1, 1, 1], false);
        }
        const m = s.mesh(wood);
        m.castShadow = true;
        hinge.add(m);
        if (!solid) hinge.add(pane.mesh(glass, 3));
        hinge.position.set(x, door.street, -y);
        own.add(hinge);
        if (solid) {
          const same = hinge.clone();
          same.rotation.y = Math.atan2(-door.out[0], door.out[1]);
          within.add(same);
        }
        return { hinge, side };
      });
      if (frame) {
        const c = new THREE.Color(frame.tone),
          tint: Tint = [c.r, c.g, c.b],
          s = new Shell(),
          mid = sizes.front + 0.08 - frame.deep / 2,
          line = (a: number, b: number): Segment => [...spotOf(door, a, mid), ...spotOf(door, b, mid)],
          z = door.street - 0.3,
          top = door.street + high;
        for (const e of [-1, 1]) s.box(line(e * open, e * (open + frame.wide)), z, top + frame.high, frame.deep, tint);
        s.box(line(-open, open), top, top + frame.high, frame.deep, tint);
        s.box(
          line(-open - frame.wide - 0.1, open + frame.wide + 0.1),
          top + frame.high,
          top + frame.high + 0.14,
          frame.deep + 0.2,
          tint,
        );
        const m = s.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
        m.castShadow = true;
        own.add(m);
        const name =
          !nth &&
          frame.name &&
          plates([
            {
              ...frame.name,
              at: [...spotOf(door, 0, sizes.front + 0.1), top + frame.high / 2],
              turn: (Math.atan2(door.out[1], door.out[0]) * 180) / Math.PI,
              tip: 0,
              wide: Math.min(4 * (frame.high - 0.3), 2 * open),
            },
          ]);
        if (name) own.add(name);
      }
      return { lane: l, leaves, solid, round, shut: Math.atan2(-door.out[0], door.out[1]), wide: -1 };
    });
    for (const {
      at: [x, y],
      out: [u, v],
      half,
      low,
      high,
    } of panes)
      steady.wall(
        [x + v * half + u * 0.02, y - u * half + v * 0.02, x - v * half + u * 0.02, y + u * half + v * 0.02],
        low,
        high,
        [1, 1, 1],
        false,
      );
    if (approach?.steps.length) {
      const { page } = placed(site),
        s = new Shell(),
        c = new THREE.Color(approach.tone),
        tint: Tint = [c.r, c.g, c.b];
      for (const {
        box: [x0, y0, x1, y1],
        from,
        high,
      } of approach.steps)
        s.box(
          [...page([(x0 + x1) / 2, y0]), ...page([(x0 + x1) / 2, y1])],
          site.street + from,
          site.street + from + high,
          x1 - x0,
          tint,
        );
      const m = s.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
      m.castShadow = m.receiveShadow = true;
      own.add(m);
    }
    outdoors.add(own);
    const daylight = bright.mesh(day);
    street.add(daylight, steady.mesh(day));
    hall.add(street);
    return {
      day,
      street,
      own,
      proud: all.some((one) => one.solid) ? PROUD : 0,
      closed: (l) => {
        const one = all.find((a) => a.lane === l);
        return !one || (one.solid && one.wide <= 0);
      },
      sees: (open) => {
        for (const { lane, leaves, round } of all)
          if (round) for (const { hinge } of leaves) hinge.visible = !open.has(lane);
      },
      step: (dt, who, x, y, pace, may) => {
        const night = uni.uNight.value,
          close = Math.hypot(x - gates.all[0].door.at[0], y - gates.all[0].door.at[1]) < sizes.lamp.far;
        for (const lamp of lamps) {
          lamp.visible = close && night > 0.02;
          lamp.intensity = sizes.lamp.power * night;
        }
        for (const one of all) {
          if (one.round) continue;
          const { door } = one.lane,
            near = (px: number, py: number, room: number): boolean =>
              Math.abs(outOf(door, px, py) - sizes.front) < room &&
              Math.hypot(px - door.at[0], py - door.at[1]) < room + 1;
          let goal = near(x, y, Math.max(wake, pace * 1.1)) ? 1 : 0;
          if (!goal && Math.hypot(x - door.at[0], y - door.at[1]) < 60)
            for (const list of who) for (const p of list) if (near(p.x, p.y, PEOPLE)) goal = 1;
          if (!may) goal = 0;
          const was = Math.max(0, one.wide),
            next = Math.max(
              0,
              Math.min(1, was + Math.sign(goal - was) * Math.min(Math.abs(goal - was), dt / sizes.slide)),
            );
          if (next === one.wide) continue;
          one.wide = next;
          const same = back.get(one.lane);
          if (same) {
            same.visible = next === 0;
            daylight.visible = next > 0;
          }
          const ease = 1 - (1 - next) ** MORE;
          for (const { hinge, side } of one.leaves)
            hinge.rotation.y = one.shut - side * ease * (one.solid ? SQUARE : WIDE);
        }
      },
    };
  };
