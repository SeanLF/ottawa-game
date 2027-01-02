import * as THREE from "three";
import { appear, type Held, shades } from "../../../base/drawing/batch.ts";

export interface Circle {
  x: number;
  y: number;
  r: number;
}
type Pieces = { group?: THREE.Object3D; held: readonly Pick<Held, "bed" | "instance" | "ball">[] };
export const TURN = Math.cos((4 * Math.PI) / 180);
const MOVE = 8,
  WIDER = 0.08,
  ROOM = 12,
  ASIDE = 20;
export const shadesHim = (gap: number, cast: Circle | null): boolean => !cast || gap < cast.r + ROOM + ASIDE;
const casts = ({ center: c, radius }: THREE.Sphere, cast: Circle): boolean =>
  Math.hypot(c.x - cast.x, c.z + cast.y) < cast.r + radius + ROOM;
const everything = (): boolean => true,
  none = (): boolean => false;
export const pictured = (
  { center: c, radius }: THREE.Sphere,
  planes: readonly THREE.Plane[],
  eye: THREE.Vector3,
  room = ROOM,
): boolean => {
  const reach = radius + room + WIDER * c.distanceTo(eye);
  for (let k = 0; k < 4; k += 1) if (planes[k].distanceToPoint(c) < -reach) return false;
  return true;
};
export const sight = <B extends object>(
  ballOf: (b: B) => THREE.Sphere | null,
  show: (b: B, on: boolean) => void,
  dim: (b: B, seen: (ball: THREE.Sphere) => boolean) => void = () => {},
) => {
  const off = new Set<B>(),
    way = new THREE.Vector3(),
    now = new THREE.Vector3(),
    from = new THREE.Vector3(1e9, 0, 0),
    both = new THREE.Matrix4(),
    view = new THREE.Frustum();
  let wide = 0,
    mark = -1;
  const set = (b: B, on: boolean): void => {
    if (on !== off.has(b)) return;
    if (on) off.delete(b);
    else off.add(b);
    show(b, on);
  };
  return {
    step: (all: Iterable<B>, eye: THREE.PerspectiveCamera | null, cast: Circle, tide: number): void => {
      if (!eye) {
        for (const b of off) set(b, true);
        for (const b of all) dim(b, everything);
        mark = -1;
        return;
      }
      eye.getWorldDirection(now);
      if (
        mark === tide &&
        now.dot(way) > TURN &&
        from.distanceTo(eye.position) < MOVE &&
        Math.abs(eye.projectionMatrix.elements[0] - wide) < 0.01
      )
        return;
      way.copy(now);
      from.copy(eye.position);
      wide = eye.projectionMatrix.elements[0];
      mark = tide;
      view.setFromProjectionMatrix(both.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
      const inView = (one: THREE.Sphere): boolean => pictured(one, view.planes, eye.position);
      for (const b of all) {
        const ball = ballOf(b);
        if (!ball) continue;
        const seen = inView(ball);
        set(b, seen || casts(ball, cast));
        dim(b, seen ? inView : none);
      }
    },
    forget: (b: B): void => {
      off.delete(b);
    },
    hidden: (b: B): boolean => off.has(b),
  };
};
export const sightOf = <B extends Pieces>(bounds?: (b: B) => THREE.Sphere) => {
  const balls = new WeakMap<B, { ball: THREE.Sphere; of: number }>();
  return sight<B>(
    (b) => {
      const had = balls.get(b);
      if (had?.of === b.held.length) return had.ball.isEmpty() ? null : had.ball;
      const ball = bounds?.(b) ?? new THREE.Sphere();
      for (const h of b.held) ball.union(h.ball);
      balls.set(b, { ball, of: b.held.length });
      return ball.isEmpty() ? null : ball;
    },
    (b, on) => {
      if (b.group) b.group.visible = on;
      for (const h of b.held) appear(h, on);
    },
    (b, seen) => {
      for (const h of b.held) shades(h, !seen(h.ball));
    },
  );
};
