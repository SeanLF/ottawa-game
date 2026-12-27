import type * as Rapier from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";
import {
  cellsOf,
  type Frame,
  frame,
  LIMBS,
  PIECES,
  type Placed,
  placed,
  piecesOf,
  type Root,
  type Sort,
} from "./body.ts";
import numbers from "./numbers.json" with { type: "json" };
import { DOLL, type Engine } from "./groups.ts";
import { buoys, type Dips, type Level } from "./water.ts";

/** `falls` as long as the physics moves him, and `lies` when he has come to rest: then he is told of once more and forgotten. */
export const STATES = ["falls", "lies"] as const;
type State = (typeof STATES)[number];
export interface Start {
  sort: Sort;
  root: Root /** His bones now, twelve numbers each. */;
  cells: ArrayLike<number> /** His own speed, in scene metres a second. */;
  speed: readonly [
    number,
    number,
    number,
  ] /** What threw him without touching him: from where, and how fast that makes him. */;
  burst?: {
    from: readonly [number, number, number];
    push: number;
  } /** Something light that met him: how fast that makes him as a whole, and how high over his feet it met him. */;
  blow?: { way: readonly [number, number, number]; high: number };
}
interface Cone {
  of: number;
  on: number;
  room: number;
  heavy: number;
  first: Quaternion;
}
export interface Doll {
  sort: Sort;
  size: number;
  root: Root;
  state: State;
  age: number;
  still: number /** How fast he was at first. */;
  first: number;
  pieces: Placed[];
  bodies: Rapier.RigidBody[];
  cones: Cone[] /** Where water lifts each piece, once he is in it, and for how many seconds he has been. */;
  dips: Dips[];
  wet: number;
}
const own = numbers.dolls,
  AHEAD = new Vector3(0, 0, 1),
  UP = new Vector3(0, 1, 0),
  ROUND = 0.04,
  /** How far behind the feet of somebody on his back his chest is, as the rules of the city count. */ CHEST = 0.9,
  LIFTS = 0.3,
  LEAST = 0.3,
  NARROW = 0.4,
  THICK = 0.24,
  SWIRLS = 4,
  sea = numbers.water;
const v = new Vector3(),
  q = new Quaternion(),
  a = new Quaternion(),
  b = new Quaternion(),
  rel = new Quaternion(),
  axis = new Vector3(),
  spin = new Vector3();
/** How much of a blow each piece takes: most where it met him, and the whole man takes all of it. */
export const struckAt = (highs: readonly number[], at: number): number[] => {
  const takes = highs.map((h) => LEAST + Math.exp(-(((h - at) / NARROW) ** 2))),
    all = LIMBS.reduce((n, l) => n + PIECES[l].heavy, 0),
    mean = LIMBS.reduce((n, l, i) => n + PIECES[l].heavy * takes[i], 0) / all;
  return takes.map((n) => n / mean);
};
/** People who fall, each made of eleven stiff pieces. `floor` is the height of the ground at a spot, or null where nobody knows it. */
export const dolls = (
  R: Engine,
  world: Rapier.World,
  floor: (x: number, z: number) => number | null,
  water: Level = () => null,
) => {
  const all = new Map<number, Doll>(),
    /** What the city calls the ground: the water where there is any. */ top = (x: number, z: number): number | null =>
      water(x, z) ?? floor(x, z);
  const shapes = (f: Frame, i: number, size: number, k: number): Rapier.ColliderDesc[] => {
    const limb = LIMBS[i],
      { boxes = [], rods = [], heavy } = PIECES[limb],
      many = boxes.length + rods.length,
      hold = f.holds[i],
      dressed = (d: Rapier.ColliderDesc): Rapier.ColliderDesc =>
        d
          .setMass((heavy * size ** 3) / many)
          .setFriction(own.grip)
          .setRestitution(0.05)
          .setCollisionGroups(DOLL(k));
    return [
      ...boxes.map(({ at, half }) =>
        dressed(
          R.ColliderDesc.roundCuboid(
            (half[0] - ROUND) * size,
            (half[1] - ROUND) * size,
            (half[2] - ROUND) * size,
            ROUND * size,
          ).setTranslation(at[0] * size, at[1] * size, at[2] * size),
        ),
      ),
      ...rods.map(({ a: from, b: to, thick }) => {
        const p = f.end(limb, from),
          e = f.end(limb, to),
          way = e.clone().sub(p),
          mid = p.add(e).multiplyScalar(0.5).sub(hold).multiplyScalar(size),
          long = way.length() * size;
        q.setFromUnitVectors(UP, way.normalize());
        return dressed(
          R.ColliderDesc.capsule(Math.max(0.005, long / 2 - thick * size * 0.4), thick * size)
            .setTranslation(mid.x, mid.y, mid.z)
            .setRotation(q),
        );
      }),
    ];
  };
  const ends = (d: Doll): void => {
    for (const body of d.bodies) world.removeRigidBody(body);
    d.bodies = [];
    d.cones = [];
  };
  const drop = (slot: number): void => {
    const d = all.get(slot);
    if (d) {
      ends(d);
      all.delete(slot);
    }
  };
  const begin = (slot: number, { sort, root, cells, speed, burst, blow }: Start): void => {
    drop(slot);
    const f = frame(sort),
      { size } = root,
      pieces = placed(),
      bodies: Rapier.RigidBody[] = [],
      cones: Cone[] = [];
    let first = 0;
    piecesOf(sort, cells, root, pieces);
    const shares = blow
      ? struckAt(
          pieces.map((p) => p.at.y - root.y),
          blow.high,
        )
      : null;
    pieces.forEach(({ at, turn }, i) => {
      const push = burst
        ? v
            .set(at.x - burst.from[0], Math.max(0.35, at.y - burst.from[1]), at.z - burst.from[2])
            .normalize()
            .multiplyScalar(burst.push * (0.75 + 0.5 * ((i * 0.618 + slot * 0.33) % 1)))
        : v.set(0, 0, 0);
      if (blow && shares)
        v.set(push.x + blow.way[0] * shares[i], push.y + blow.way[1] * shares[i], push.z + blow.way[2] * shares[i]);
      first = Math.max(first, Math.hypot(speed[0] + push.x, speed[1] + push.y, speed[2] + push.z));
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(at.x, at.y, at.z)
          .setRotation(turn)
          .setLinvel(speed[0] + push.x, speed[1] + push.y, speed[2] + push.z)
          .setAngularDamping(own.turns)
          .setLinearDamping(0.04)
          .setCcdEnabled(true),
      );
      for (const shape of shapes(f, i, size, slot)) world.createCollider(shape, body);
      bodies.push(body);
    });
    LIMBS.forEach((limb, i) => {
      const { on, hinge, cone, heavy } = PIECES[limb],
        joint = f.joints[i];
      if (!on || !joint) return;
      const k = LIMBS.indexOf(on),
        one = joint.clone().sub(f.holds[k]).multiplyScalar(size),
        two = joint.clone().sub(f.holds[i]).multiplyScalar(size),
        rod = PIECES[limb].rods?.[0];
      const data =
          hinge && rod
            ? R.JointData.revolute(
                one,
                two,
                f.end(limb, rod.b).sub(f.end(limb, rod.a)).cross(AHEAD).normalize().multiplyScalar(hinge[2]),
              )
            : R.JointData.spherical(one, two),
        made = world.createImpulseJoint(data, bodies[k], bodies[i], true);
      made.setContactsEnabled(false);
      if (hinge) (made as Rapier.RevoluteImpulseJoint).setLimits(hinge[0], hinge[1]);
      if (cone)
        cones.push({
          of: i,
          on: k,
          room: cone,
          heavy: heavy * size ** 5,
          first: pieces[k].turn.clone().invert().multiply(pieces[i].turn),
        });
    });
    all.set(slot, {
      sort,
      size,
      root: { ...root },
      state: "falls",
      age: 0,
      still: 0,
      first,
      pieces,
      bodies,
      cones,
      dips: [],
      wet: 0,
    });
  };
  /** What muscles and joints allow: at first he keeps his pose, then only the end of what a joint can do pushes back. */
  const holds = ({ bodies, cones, age }: Doll, dt: number): void => {
    const tone = Math.exp(-age / own.tone);
    for (const { of, on, room, heavy, first } of cones)
      for (let n = 0; n < 2; n += 1) {
        const free = n ? 0 : room,
          strong = n ? 0.6 * tone : 1;
        if (strong < 0.02) continue;
        a.copy(bodies[on].rotation() as Quaternion);
        b.copy(bodies[of].rotation() as Quaternion);
        rel.copy(a).invert().multiply(b);
        if (n) rel.multiply(q.copy(first).invert());
        if (rel.w < 0) rel.set(-rel.x, -rel.y, -rel.z, -rel.w);
        const angle = 2 * Math.acos(Math.min(1, rel.w)),
          over = angle - free;
        if (over <= 0 || angle < 1e-3) continue;
        axis.set(rel.x, rel.y, rel.z).normalize().applyQuaternion(a);
        spin.copy(bodies[of].angvel() as Vector3).sub(bodies[on].angvel() as Vector3);
        axis.multiplyScalar(
          -strong *
            heavy *
            own.swing *
            (Math.min(over, 0.6) * own.pulls * dt * 60 + own.slows * Math.max(0, spin.dot(axis))),
        );
        bodies[of].applyTorqueImpulse(axis, true);
        bodies[on].applyTorqueImpulse(axis.negate(), true);
      }
  };
  /** A chest full of air carries the rest of him, who weighs about as much as water. */
  const floats = (d: Doll, dt: number): void => {
    const p = d.pieces[0].at,
      level = water(p.x, p.z);
    if (level === null || Math.min(...d.pieces.map(({ at }) => at.y)) > level + THICK) return;
    if (!d.dips.length) {
      d.dips = d.bodies.map((body, i) => {
        const at = body.translation(),
          com = v
            .copy(body.worldCom() as Vector3)
            .sub(at as Vector3)
            .applyQuaternion(q.copy(body.rotation() as Quaternion).invert());
        return Float32Array.of(
          com.x,
          com.y,
          com.z,
          THICK * d.size,
          body.mass() / (LIMBS[i] === "chest" ? sea.breath : sea.people),
        );
      });
      for (const body of d.bodies) body.setAngularDamping(SWIRLS);
    }
    let wet = 0;
    d.bodies.forEach((body, i) => {
      wet += buoys(body, d.dips[i], water, dt);
    });
    if (wet > 1) d.wet += dt;
  };
  /** Nothing of him goes under the street, however hard it was hit. */
  const lifts = ({ bodies, size, root }: Doll): void => {
    for (const [i, body] of bodies.entries()) {
      const p = body.worldCom(),
        low = floor(p.x, p.z) ?? root.y,
        room = (PIECES[LIMBS[i]].rods?.[0].thick ?? 0.08) * size * 0.7;
      if (p.y >= low + room) continue;
      const at = body.translation(),
        fast = body.linvel();
      body.setTranslation({ x: at.x, y: at.y + (low + room - p.y) * LIFTS, z: at.z }, true);
      if (fast.y < 0) body.setLinvel({ x: fast.x, y: 0, z: fast.z }, true);
    }
  };
  /** The spot that the rules of the city take for somebody who lies on his back there: his feet, and his face away from his head. */
  const laid = (d: Doll): void => {
    const f = frame(d.sort),
      hips = d.pieces[0].at,
      chest = v
        .copy(f.at("spine_05"))
        .sub(f.holds[1])
        .multiplyScalar(d.size)
        .applyQuaternion(d.pieces[1].turn)
        .add(d.pieces[1].at),
      dx = hips.x - chest.x,
      dz = hips.z - chest.z,
      long = Math.hypot(dx, dz) || 1;
    d.root = {
      ...d.root,
      x: chest.x + (dx / long) * CHEST * d.size,
      z: chest.z + (dz / long) * CHEST * d.size,
      turn: Math.atan2(dx, dz),
    };
    d.root.y = top(d.root.x, d.root.z) ?? d.root.y;
  };
  return {
    all,
    begin,
    drop,
    alive: (): number => {
      let n = 0;
      for (const d of all.values()) if (d.state === "falls") n += 1;
      return n;
    },
    before: (dt: number): void => {
      for (const d of all.values())
        if (d.state === "falls") {
          holds(d, dt);
          floats(d, dt);
        }
    },
    shift: (d: Doll, { x, z }: { x: number; z: number }): void => {
      if (!x && !z) return;
      d.root.x += x;
      d.root.z += z;
      d.bodies.forEach((body, i) => {
        const { at } = d.pieces[i];
        at.set(at.x + x, at.y, at.z + z);
        body.setTranslation(at, true);
      });
    },
    /** `hits` is how fast the fastest ride near him drives: no arm or leg gets much faster than what threw him, but for what the fall adds. */
    after: (dt: number, hits = 0): void => {
      for (const d of all.values()) {
        d.age += dt;
        if (d.state !== "falls") continue;
        lifts(d);
        const most = Math.max(d.first, hits) * own.whips + (d.age + 0.2) * numbers.world.gravity;
        let fast = 0;
        d.bodies.forEach((body, i) => {
          const p = body.translation(),
            r = body.rotation(),
            s = body.linvel(),
            v = Math.hypot(s.x, s.y, s.z);
          if (v > most) body.setLinvel({ x: (s.x * most) / v, y: (s.y * most) / v, z: (s.z * most) / v }, true);
          d.pieces[i].at.set(p.x, p.y, p.z);
          d.pieces[i].turn.set(r.x, r.y, r.z, r.w);
          fast = Math.max(fast, Math.min(v, most));
        });
        d.root.x = d.pieces[0].at.x;
        d.root.z = d.pieces[0].at.z;
        d.root.y = top(d.root.x, d.root.z) ?? d.root.y;
        if (d.age >= own.tires && d.age - dt < own.tires)
          for (const body of d.bodies) {
            body.setAngularDamping(5);
            body.setLinearDamping(1.2);
          }
        d.still = fast < own.calm ? d.still + dt : 0;
        if (d.wet ? d.wet <= sea.comes : d.still <= own.rests && d.age <= own.most) continue;
        ends(d);
        laid(d);
        d.state = "lies";
      }
    },
    /** Whoever lies still has been told of, and is the page's from now on. */
    clears: (): void => {
      for (const [slot, d] of all) if (d.state === "lies") drop(slot);
    },
    write: (d: Doll, out: Float32Array, from: number): void => {
      cellsOf(d.sort, d.pieces, d.root, out, from);
    },
    /** The fastest of his pieces, for how small the steps have to be. */
    fastest: (): number => {
      let most = 0;
      for (const d of all.values())
        for (const body of d.bodies) {
          const s = body.linvel();
          most = Math.max(most, Math.hypot(s.x, s.y, s.z));
        }
      return most;
    },
  };
};
