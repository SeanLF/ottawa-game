import * as THREE from "three";
import { carve, fill } from "../../../base/contracts/cuts.ts";
import type { CityView, Doorway, Picture, RoomView } from "../../../base/contracts/picture.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { cursor, type Hit } from "../../../interface/browser-page/ground-cursor.ts";
import { type Eye, eyeOutside, opening, past, THROUGH } from "./door-side.ts";
import sizes from "./doors.json" with { type: "json" };
import {
  barred,
  facing,
  frontOf,
  inFront,
  type Lane,
  lanes,
  opensWith,
  outOf,
  sights,
  spotOf,
} from "./doorway-lanes.ts";
import { type Plan, type Point, rules, type Segment } from "./plan.ts";
import { beyond, type Opening, type Portal } from "./portal.ts";
import { pictureOf } from "./portal-view.ts";

type CityPicture = CityView<THREE.Scene, THREE.PerspectiveCamera>;
export type Look = Doorway<THREE.Scene, THREE.PerspectiveCamera>;
export interface World {
  city: CityPicture;
  draw: (views: Picture<THREE.Scene, THREE.PerspectiveCamera>) => void;
}
export interface Leaves {
  day: THREE.MeshBasicMaterial;
  street: THREE.Object3D;
  own: THREE.Object3D;
  closed?: (l: Lane) => boolean;
  offset?: number;
  step: (
    dt: number,
    who: Iterable<{ x: number; y: number }>[],
    x: number,
    y: number,
    pace: number,
    open: (l: Lane) => boolean,
  ) => void;
  sees?: (open: ReadonlySet<Lane>) => void;
}
export type Seen = { o: Opening; box: NonNullable<ReturnType<Portal["boxOf"]>> };
export interface View {
  o: Opening;
  sees: (x: number, y: number, z: number) => boolean;
  corner?: boolean;
}
interface Walls {
  outdoors: THREE.Scene;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  plan: Plan;
  view: Portal;
  leaves: (gates: ReturnType<typeof lanes>) => Leaves;
  shown: (level: number) => boolean;
  whole?: () => boolean;
  welcome?: () => boolean;
  holds: () => boolean;
  views?: readonly View[];
  over?: ReadonlyMap<number, number>;
}
const HOLD = 4,
  SETTLE = 900;
const NONE: ReadonlySet<Lane> = new Set();
const inLine = (a: Opening, b: Opening): boolean =>
  Math.abs((a.at[0] - b.at[0]) * b.out[0] + (a.at[1] - b.at[1]) * b.out[1]) < 0.1 &&
  a.out[0] * b.out[0] + a.out[1] * b.out[1] > 0.99;

const CARVED = 14;
export const house = ({
  outdoors,
  scene,
  camera,
  plan,
  view,
  leaves,
  shown,
  whole = () => plan.stories.every((s) => shown(s.level)),
  welcome = () => true,
  holds,
  over,
  views = [],
}: Walls) => {
  const gates = lanes(plan),
    sides: Record<number, Segment[]> = {},
    sight = sights(plan);
  for (const s of plan.stories)
    sides[s.level] = lanes({ ...plan, doors: plan.doors.filter((d) => d.level === s.level) }).inner;
  const walk = rules(plan, sides),
    doors = leaves(gates),
    pin = cursor(scene, camera, (x, y, near) => walk.ground(x, y, near) ?? near);
  doors.street.visible = false;
  const openings = new Map(gates.all.map((l) => [l, { from: opening(l, 0), into: opening(l, doors.offset ?? 0) }]));
  let joined = false,
    settling = SETTLE,
    seen: Seen[] = [],
    high: number | null = null;
  const within = (): boolean => me.indoors !== null && me.indoors !== undefined && holds();
  const nearest = (x: number, y: number): Lane =>
    gates.all.reduce((a, b) =>
      Math.hypot(b.door.at[0] - x, b.door.at[1] - y) < Math.hypot(a.door.at[0] - x, a.door.at[1] - y) ? b : a,
    );
  const eye = (): Eye => [camera.position.x, -camera.position.z],
    inside = (): boolean => within() && !eyeOutside(nearest(me.x, me.y), eye());
  const room: RoomView<THREE.Scene, THREE.PerspectiveCamera> = { kind: "room", scene, camera };
  const above = new THREE.PerspectiveCamera();
  const cityThrough = (city: CityPicture): CityPicture => {
    if (high === null && (joined || !seen.length)) return city;
    above.copy(camera, false);
    if (high !== null) {
      above.near = high;
      above.updateProjectionMatrix();
    } else {
      beyond(above, seen[0].o);
    }
    return { ...city, camera: above };
  };
  const drawn = opensWith(shown),
    open = (l: Lane): boolean => within() || (drawn(l) && welcome());
  const lane: typeof gates.lane = (x, y, z) => {
    const l = gates.lane(x, y, z);
    return !l || open(l) ? l : barred(l);
  };
  const base = {
    scene,
    walk,
    pin,
    outer: { edges: gates.outer },
    edges: walk.edges,
    nearest,
    outline: plan.outline,
    lane,
    porch: gates.porch,
    holds: within,
    pass: (z: number): void => {
      const now = gates.within(me.x, me.y, z);
      if (now !== undefined && now !== (me.indoors ?? null)) me.indoors = now;
    },
    ready: whole,
    close: (x: number, y: number): boolean => plan.doors.some((d) => Math.hypot(d.at[0] - x, d.at[1] - y) < sizes.eyes),
    mouth: (x: number, y: number): boolean => plan.doors.some((d) => inFront(d, x, y)),
    faces: (x: number, y: number): boolean => plan.doors.some((d) => facing(d, x, y)),
    inner: (l: Lane): Point => [...spotOf(l.door, 0, -l.door.run - 2.4)],
    before: (l: Lane): Point => [...spotOf(l.door, 0, -l.door.run - 0.9)],
    outside: (l: Lane, far: number): Point => [...spotOf(l.door, 0, frontOf(l.door) + (l.door.porch?.deep ?? 0) + far)],
    ground: walk.ground,
    footing: walk.footing,
    may: walk.may,
    hit: (px: number, py: number): Hit | null => {
      const v = new THREE.Vector3((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5)
          .unproject(camera)
          .sub(camera.position)
          .normalize(),
        o = camera.position,
        from = [o.x, -o.z, o.y] as [number, number, number],
        ahead = [v.x, -v.z, v.y] as [number, number, number],
        m = walk.meet(from, ahead),
        out = gates.through(from, ahead);
      if (out && (!m || out.t < m.t))
        return {
          x: o.x + v.x * out.t,
          y: -(o.z + v.z * out.t),
          z: o.y + v.y * out.t,
          kind: "wall",
          normal: [-out.lane.door.out[0], 0, out.lane.door.out[1]],
          far: out.t,
        };
      return (
        m && {
          x: o.x + v.x * m.t,
          y: -(o.z + v.z * m.t),
          z: m.z,
          kind: m.kind,
          normal: m.kind === "ground" ? [0, 1, 0] : [m.normal[0], 0, -m.normal[1]],
          far: m.t,
        }
      );
    },
    carry: (dt: number, z: number): void => {
      const r = walk.ramp(me.x, me.y, z);
      if (!r || r.still || Math.abs(r.side) < 0.1) return;
      const pace = r.side > 0 ? 0.5 : -0.5;
      me.x += r.ux * pace * dt;
      me.y += r.uy * pace * dt;
    },
    stands: (yes: boolean): void => {
      doors.own.visible = yes;
    },
    aloft: (): boolean => high !== null,
    look: (z: number): boolean => {
      const inn = inside();
      seen = [];
      joined = false;
      let beside: Opening | null = null;
      high = inn ? (over?.get(walk.near(z).level) ?? null) : null;
      doors.sees?.(NONE);
      if (high !== null) return true;
      for (const [l, { from, into }] of openings) {
        const far = Math.hypot(me.x - l.door.at[0], me.y - l.door.at[1]),
          out = outOf(l.door, me.x, me.y) - frontOf(l.door);
        if (far < CARVED && (inn || drawn(l))) carve(l, from);
        else fill(l);
        if (
          far > (inn ? sizes.seen : sizes.live) ||
          doors.closed?.(l) ||
          (inn
            ? out >= 0 || Math.abs(z - l.door.street) > HOLD || !sight(l, me.x, me.y)
            : past(l, eye()) < -THROUGH || !drawn(l))
        )
          continue;
        const o = inn ? from : into,
          box = view.boxOf(camera, o);
        if (box) seen.push({ o, box });
      }
      if (inn)
        for (const { o, sees } of views) {
          const box = sees(me.x, me.y, z) ? view.boxOf(camera, o) : null;
          if (box) {
            seen.push({ o, box });
            beside = o;
          }
        }
      if (inn && seen.length > 1) {
        const met = seen.filter(({ o }) => views.some((v) => v.corner && v.o === o));
        joined = met.length > 1;
        seen = joined ? met : [seen.reduce((a, b) => (b.box.w * b.box.h > a.box.w * a.box.h ? b : a))];
      }
      if (seen.length)
        doors.sees?.(
          new Set(
            [...openings]
              .filter(([, { from, into }]) =>
                seen.some(({ o }) => o === from || o === into || (o === beside && inLine(from, o))),
              )
              .map(([l]) => l),
          ),
        );
      if (settling > 0) settling -= 1;
      return !inn || seen.length > 0 || settling > 0;
    },
    rest: (): void => {
      for (const l of openings.keys()) fill(l);
      seen = [];
      high = null;
      doors.sees?.(NONE);
    },
    draw: ({ city, draw }: World, more: readonly Look[] = []): void => {
      if (!inside()) {
        doors.street.visible = false;
        const doorways = seen.length ? [{ openings: seen.map(({ o }) => o), room }, ...more] : more;
        draw([{ ...city, doorways }]);
        return;
      }
      if (outdoors.fog) doors.day.color.copy(outdoors.fog.color);
      const outsideVisible = high !== null || seen.length > 0;
      doors.street.visible = !outsideVisible;
      draw(pictureOf(cityThrough(city), room, outsideVisible));
    },
  };
  return {
    gates,
    doors,
    within,
    base,
    open,
    room,
    sights: (): readonly Seen[] => seen,
    peeked: () => seen.length > 0,
  };
};
