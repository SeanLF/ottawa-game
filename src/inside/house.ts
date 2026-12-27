import * as THREE from "three";
import { me, sunWay } from "../core/core";
import { cursor, type Hit } from "../page/cursor";
import { uLook } from "../look/install";
import { uSeason } from "../winter/season";
import sizes from "./doors.json";
import { dry } from "./dry";
import { type Lane, lanes, outOf, sideOf, sights, spotOf } from "./lanes";
import { type Plan, type Point, rules, type Segment } from "./plan";
import type { Look, Opening, Portal } from "./portal";

export type World = (eye: THREE.PerspectiveCamera) => void;
/** What moves in the doorways: the leaves, and a bright sheet for the street while the city is not drawn. */
export interface Leaves {
  day: THREE.MeshBasicMaterial;
  street: THREE.Object3D;
  own: THREE.Object3D /** Whether one cannot look through this door now: the city behind it is not drawn. */;
  closed?: (
    l: Lane,
  ) => boolean /** Metres that the opening stands before the wall for whoever looks in: an old model can have a painted door right in the wall. */;
  proud?: number;
  step: (
    dt: number,
    who: Iterable<{ x: number; y: number }>[],
    x: number,
    y: number,
    pace: number,
    /** Whether there is a room behind them already. */ open: boolean,
  ) => void /** Tells which doors one looks through now. */;
  sees?: (open: ReadonlySet<Lane>) => void;
}
export type Seen = { o: Opening; box: NonNullable<ReturnType<Portal["boxOf"]>> };
/** A wall of glass to the city, in line with the front of the doors beside it. */
export interface View {
  o: Opening;
  sees: (
    x: number,
    y: number,
    z: number,
  ) => boolean /** It meets another one at a corner: the city behind them is one picture, and nothing of the house may stand before it in the city. */;
  corner?: boolean;
}
interface Walls {
  outdoors: THREE.Scene;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  plan: Plan;
  view: Portal;
  leaves: (gates: ReturnType<typeof lanes>) => Leaves /** Whether his eye may look in already. */;
  shown: () => boolean /** Whether it lets visitors in at this hour; always when it does not say. */;
  welcome?: () => boolean /** Whether he is in this house, not in another one. */;
  holds: () => boolean /** Its walls of glass, and who stands where he sees the city through them. */;
  views?: readonly View[] /** Its floors high over the city, and how many metres round him nothing of the city is drawn there: the outside of the house stands in the city too. */;
  over?: ReadonlyMap<number, number>;
}
const BEFORE = 0.7,
  TRICKLE = 45,
  HOLD = 4,
  SETTLE = 900;
const NONE: ReadonlySet<Lane> = new Set();
/** Whether a door stands in the same wall as a wall of glass, so that both show the same picture. */
const inLine = (a: Opening, b: Opening): boolean =>
  Math.abs((a.at[0] - b.at[0]) * b.out[0] + (a.at[1] - b.at[1]) * b.out[1]) < 0.1 &&
  a.out[0] * b.out[0] + a.out[1] * b.out[1] > 0.99;
/** What one sees through an open door before the room is drawn. */
export const WARM = new THREE.Color(0.72, 0.64, 0.52);

/** One house with doors on the street: the one rule for whether he is in it, which walls hold him, what the floor is, and how one world shows through the doors of the other. */
export const house = ({
  outdoors,
  scene,
  renderer,
  camera,
  plan,
  view,
  leaves,
  shown,
  welcome = () => true,
  holds,
  over,
  views = [],
}: Walls) => {
  const gates = lanes(plan),
    sides: Record<number, Segment[]> = {},
    sight = sights(plan),
    size = new THREE.Vector2(),
    scout = new THREE.PerspectiveCamera(100, 1.8, camera.near, camera.far);
  for (const s of plan.stories)
    sides[s.level] = lanes({ ...plan, doors: plan.doors.filter((d) => d.level === s.level) }).inner;
  const walk = rules(plan, sides),
    doors = leaves(gates),
    pin = cursor(scene, camera, (x, y, near) => walk.ground(x, y, near) ?? near),
    way = new THREE.Vector3();
  const opening = ({ door, high }: Lane, more: number): Opening => ({
      at: spotOf(door, 0, sizes.front + more),
      out: door.out,
      half: door.half,
      low: door.street,
      high: door.street + high,
    }),
    openings = new Map(gates.all.map((l) => [l, { from: opening(l, 0), into: opening(l, doors.proud ?? 0) }]));
  let turn = 0,
    joined = false,
    settling = SETTLE,
    seen: Seen[] = [],
    high: number | null = null;
  const within = (): boolean => me.indoors !== null && me.indoors !== undefined && holds();
  const nearest = (x: number, y: number): Lane =>
    gates.all.reduce((a, b) =>
      Math.hypot(b.door.at[0] - x, b.door.at[1] - y) < Math.hypot(a.door.at[0] - x, a.door.at[1] - y) ? b : a,
    );
  const room: World = (eye) => {
    const snow = { ...uSeason.value },
      traced = uLook.value.x,
      light = renderer.toneMappingExposure,
      sun = way.copy(sunWay);
    Object.assign(uSeason.value, { x: 0, y: 0, z: 0, w: 0 });
    uLook.value.x = 0;
    sunWay.set(0.1, 1, 0.06);
    renderer.toneMappingExposure = 1;
    dry(() => {
      renderer.render(scene, eye);
    });
    Object.assign(uSeason.value, snow);
    uLook.value.x = traced;
    sunWay.copy(sun);
    renderer.toneMappingExposure = light;
  };
  /** From high up he sees the whole city at once: it is drawn first and in one go, and then the room before it, which is nearer than all of it. */
  const above = (city: World, clear: number): void => {
    const { near } = camera,
      auto = renderer.autoClear;
    camera.near = clear;
    camera.updateProjectionMatrix();
    try {
      city(camera);
    } finally {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    renderer.autoClear = false;
    renderer.clear(false, true, true);
    try {
      room(camera);
    } finally {
      renderer.autoClear = auto;
    }
  };
  /** The city is drawn very small now and then, so that it is not cold when he comes to a door. */
  const trickle = (city: World): void => {
    const { door } = nearest(me.x, me.y),
      z = door.street + 1.7,
      [x, y] = spotOf(door, 0, 0),
      [tx, ty] = spotOf(door, 0, 9);
    scout.position.set(x, z, -y);
    scout.lookAt(tx, z, -ty);
    scout.updateMatrixWorld();
    renderer.setViewport(0, 0, 2, 2);
    city(scout);
    renderer.getSize(size);
    renderer.setViewport(0, 0, size.x, size.y);
  };
  /** While the room behind a door is not built yet, or the house is closed, its leaves stay shut and he stops before them. Whoever is inside can always leave. */
  const open = (): boolean => within() || (shown() && welcome());
  const lane: typeof gates.lane = (x, y, z) => {
    const l = gates.lane(x, y, z);
    if (!l || open()) return l;
    return {
      ...l,
      hold: (a, b) => {
        const [p, q] = l.hold(a, b);
        return outOf(l.door, p, q) - sizes.front >= BEFORE
          ? [p, q]
          : spotOf(l.door, sideOf(l.door, p, q), sizes.front + BEFORE);
      },
    };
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
    /** Whether he is in this house. */
    holds: within,
    pass: (z: number): void => {
      const now = gates.within(me.x, me.y, z);
      if (now !== undefined && now !== (me.indoors ?? null)) me.indoors = now;
    },
    ready: shown,
    close: (x: number, y: number): boolean => plan.doors.some((d) => Math.hypot(d.at[0] - x, d.at[1] - y) < sizes.eyes),
    inner: (l: Lane): Point => [...spotOf(l.door, 0, -l.door.run - 2.4)],
    before: (l: Lane): Point => [...spotOf(l.door, 0, -l.door.run - 0.9)],
    outside: (l: Lane, far: number): Point => [...spotOf(l.door, 0, sizes.front + (l.door.porch?.deep ?? 0) + far)],
    ground: walk.ground,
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
    /** Its doors on the street are there, or not. */
    stands: (yes: boolean): void => {
      doors.own.visible = yes;
    },
    /** Whether he looks down on the city from a floor high over it. */
    aloft: (): boolean => high !== null,
    /** Finds the doors in view. Says whether the city has to be drawn and kept moving. */
    look: (z: number): boolean => {
      const inn = within();
      seen = [];
      joined = false;
      let beside: Opening | null = null;
      high = inn ? (over?.get(walk.near(z).level) ?? null) : null;
      doors.sees?.(NONE);
      if (high !== null) return true;
      for (const [l, { from, into }] of openings) {
        const far = Math.hypot(me.x - l.door.at[0], me.y - l.door.at[1]),
          out = outOf(l.door, me.x, me.y) - sizes.front;
        if (
          far > (inn ? sizes.seen : sizes.live) ||
          doors.closed?.(l) ||
          (inn ? out >= 0 || Math.abs(z - l.door.street) > HOLD || !sight(l, me.x, me.y) : out < 0 || !shown())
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
    /** Another house is nearer: nobody looks into this one. */
    rest: (): void => {
      seen = [];
      high = null;
      doors.sees?.(NONE);
    },
    /** `more` are the rooms of other houses that one sees from the street: they go into the picture with its own, in one go. */
    draw: (city: World, more: readonly Look[] = []): void => {
      doors.street.visible = within();
      if (!within()) {
        city(camera);
        const looks = seen.length ? [{ seen, back: WARM, world: room }, ...more] : more;
        if (looks.length) view.draw(camera, looks, false);
        return;
      }
      if (high !== null) {
        above(city, high);
        return;
      }
      turn += 1;
      if (!seen.length && turn % TRICKLE === 0) trickle(city);
      if (outdoors.fog) doors.day.color.copy(outdoors.fog.color);
      room(camera);
      if (seen.length) view.draw(camera, [{ seen, back: doors.day.color, world: city }], !joined);
    },
  };
  return {
    gates,
    doors,
    within,
    base,
    room,
    open,
    /** Its doors that are in view now. */ sights: (): readonly Seen[] => seen,
    /** Whether one looks through a door of it now. */ peeked: () => seen.length > 0,
  };
};
