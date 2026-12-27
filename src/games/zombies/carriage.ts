import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import { joint } from "../../people/pose.ts";
import type { Jumped } from "../../player/jumper.ts";
import { eased, type Shot } from "./stance.ts";

export type Name = "aim" | "steps" | "low" | "draw" | "shoot" | "reload" | "rest";
/** What moves.mjs wrote: a row holds the turns of all bones, where the hips are, and where the left hand is on the gun. */
export interface Sheet {
  fps: number;
  wide: number;
  acts: Record<Name, [first: number, count: number]>;
  bones: string[];
  above: number[];
  rest: number[];
  mount: number[];
  eye: number[];
  hands: number[][];
}
export type Act = readonly [first: number, count: number, fps: number, speed: number];
/** Two acts of his walk and how far the second one has come in. */
export interface Walk {
  a: Act;
  x: number;
  b: Act;
  y: number;
  k: number /** He jumps, falls or lands: then his legs are these. */;
  jump?: Jumped | null;
}
/** All shares go from 0 to 1. `aside` and `tilt` lead from where his feet point to where he looks; `sways` is how much he breathes with the gun. */
export interface Now {
  out: number;
  aim: number;
  load: number;
  stand: number;
  loads: number;
  shots: readonly Shot[];
  t: number;
  aside: number;
  tilt: number;
  sways: number /** How far his left hand has drawn back the pump, in metres. */;
  pump: number /** And how far it has gone up with the pouch of a slingshot. */;
  lift?: number;
  walk: Walk;
}
interface Pose {
  turns: Quaternion[];
  hips: Vector3;
  left: Vector3;
  roll: Quaternion;
}
/** The part of the drawing in which his hand goes to the belt, before the gun is seen. */
export const REACHES = 0.3;
const UP = new Vector3(0, 1, 0),
  LEFT = new Vector3(1, 0, 0),
  SPINE = 5,
  TWIST = 0.3,
  GLANCE = 1.1,
  FOLLOWS = 0.35,
  /** On a ride: how far his chest turns to the target, how straight his arm is, and how long a shot throws his hand up. */ LEANS = 0.8,
  STRAIGHT = 0.9,
  JOLT = 0.035;
const floats = (half: Uint16Array): Float32Array => Float32Array.from(half, (v) => DataUtils.fromHalfFloat(v));
/** His body with a gun, mixed from recorded motion in every picture: each bone is turned as seen from the ground, so the arms stay on the target while the hips walk. */
export const carriage = (sheet: Sheet, moves: Uint16Array, walks: Uint16Array) => {
  const { bones, above, acts, fps, wide } = sheet,
    n = bones.length,
    of = (name: string): number => bones.indexOf(name),
    own = floats(moves),
    rest = bones.map((_, k) => new Vector3().fromArray(sheet.rest, k * 3)),
    gaps = rest.map((p, k) => (above[k] < 0 ? p.clone() : p.clone().sub(rest[above[k]])));
  const blank = (): Pose => ({
      turns: bones.map(() => new Quaternion()),
      hips: new Vector3(),
      left: new Vector3(),
      roll: new Quaternion(),
    }),
    all = blank(),
    one = blank(),
    two = blank(),
    extra = blank(),
    legs = blank(),
    at = bones.map(() => new Vector3()),
    grip = new Vector3().fromArray(sheet.mount),
    hold = new Quaternion().fromArray(sheet.mount, 3);
  const isLeg = bones.map((b) => /^(thigh|calf|foot)/.test(b)),
    isArm = bones.map((b) => /^(upperarm|lowerarm|hand)/.test(b)),
    isHead = bones.map((b) => /^(head|lid|neck)/.test(b)),
    chain = [1, 2, 3, 4, 5].map((k) => of(`spine_0${k}`)),
    chest = of("spine_05"),
    pelvis = of("pelvis"),
    [shoulder, elbow, wrist, right, high, fore] = [
      "upperarm_l",
      "lowerarm_l",
      "hand_l",
      "hand_r",
      "upperarm_r",
      "lowerarm_r",
    ].map(of),
    head = of("head");
  /** His walk is kept as places of bones; here it becomes turns, like the rest. */
  const m = new Matrix4(),
    steps = Array.from({ length: walks.length / (n * 12) }, (_, r) => {
      const cell = (b: number): number[] =>
          Array.from(walks.subarray((r * n + b) * 12, (r * n + b + 1) * 12), (v) => DataUtils.fromHalfFloat(v)),
        place = (b: number): Matrix4 => {
          const c = cell(b);
          return new Matrix4().set(
            c[0],
            c[1],
            c[2],
            c[3],
            c[4],
            c[5],
            c[6],
            c[7],
            c[8],
            c[9],
            c[10],
            c[11],
            0,
            0,
            0,
            1,
          );
        },
        foot = (b: string): number => rest[of(b)].clone().applyMatrix4(place(of(b))).z;
      return {
        turns: bones.map((_, b) => new Quaternion().setFromRotationMatrix(place(b)).normalize()),
        hips: rest[pelvis].clone().applyMatrix4(place(pelvis)),
        apart: foot("foot_l") - foot("foot_r"),
      };
    });
  const leads = new Map<number, number>();
  /** Where in this act the left foot is furthest ahead: there the recorded steps begin. */
  const lead = ([first, count]: Act): number => {
    let best = leads.get(first);
    if (best === undefined) {
      best = 0;
      for (let k = 1; k < count; k += 1) if (steps[first + k].apart > steps[first + best].apart) best = k;
      best /= count;
      leads.set(first, best);
    }
    return best;
  };
  const mix = (into: Pose, from: Pose, share: number): void => {
    if (share <= 0) return;
    into.turns.forEach((q, k) => q.slerp(from.turns[k], share));
    into.hips.lerp(from.hips, share);
    into.left.lerp(from.left, share);
    into.roll.slerp(from.roll, share);
  };
  const q = new Quaternion(),
    p = new Vector3();
  const line = (into: Pose, r: number, share: number): void => {
    const o = r * wide,
      put = (to: Quaternion, k: number): void => {
        q.set(own[k], own[k + 1], own[k + 2], own[k + 3]);
        if (share < 1) to.slerp(q, share);
        else to.copy(q);
      },
      set = (to: Vector3, k: number): void => {
        p.set(own[k], own[k + 1], own[k + 2]);
        if (share < 1) to.lerp(p, share);
        else to.copy(p);
      };
    for (let k = 0; k < n; k += 1) put(into.turns[k], o + k * 4);
    set(into.hips, o + n * 4);
    set(into.left, o + n * 4 + 3);
    put(into.roll, o + n * 4 + 6);
  };
  /** A recorded act at a picture between two; one that goes round has no last one. */
  const act = (into: Pose, name: Name, x: number, round: boolean): Pose => {
    const [first, count] = acts[name],
      t = round ? ((x % count) + count) % count : Math.max(0, Math.min(count - 1, x)),
      low = Math.floor(t),
      f = t - low;
    line(into, first + low, 1);
    if (f > 0) line(into, first + (round ? (low + 1) % count : Math.min(count - 1, low + 1)), f);
    return into;
  };
  const walked = (into: Pose, { a, x, b, y, k }: Walk): void => {
    let had = 0;
    for (const [[first, count], t, share] of [
      [a, x, 1 - k],
      [b, y, k],
    ] as const) {
      const low = Math.floor(t),
        f = t - low;
      for (const [r, s] of [
        [first + (low % count), share * (1 - f)],
        [first + ((low + 1) % count), share * f],
      ] as const) {
        if (s <= 0) continue;
        had += s;
        const s2 = s / had;
        into.turns.forEach((to, i) => {
          if (s2 < 1) to.slerp(steps[r].turns[i], s2);
          else to.copy(steps[r].turns[i]);
        });
        if (s2 < 1) into.hips.lerp(steps[r].hips, s2);
        else into.hips.copy(steps[r].hips);
      }
    }
  };
  const yaw = new Quaternion(),
    pitch = new Quaternion(),
    turn = new Quaternion(),
    way = new Vector3(),
    pole = new Vector3(),
    goal = new Vector3(),
    was = new Vector3(),
    bend = new Quaternion(),
    gun = new Quaternion(),
    hand = new Vector3();
  /** Turns a pose from straight ahead to where he looks: the whole way for the arms, less for what is below them. */
  const faces = (into: Pose, aside: number, tilt: number, arms: number, body: number, head: number): void =>
    into.turns.forEach((to, k) => {
      if (isLeg[k]) return;
      const up = isHead[k]
        ? head
        : isArm[k]
          ? arms
          : k === pelvis
            ? 0
            : chain.includes(k)
              ? (body * (chain.indexOf(k) + 1)) / SPINE
              : (body + arms) / 2;
      to.premultiply(pitch.setFromAxisAngle(LEFT, -tilt * up)).premultiply(yaw.setFromAxisAngle(UP, aside));
    });
  const chained = (): void => {
    at[pelvis].copy(all.hips);
    for (let k = 1; k < n; k += 1) at[k].copy(gaps[k]).applyQuaternion(all.turns[above[k]]).add(at[above[k]]);
  };
  /** Bends an arm so that its hand comes to `to`. The elbow keeps to the side where it is, or goes where `towards` points. */
  const reaches = (top: number, mid: number, end: number, to: Vector3, towards: Vector3 | null): void => {
    way.copy(to).sub(at[top]).normalize();
    pole.copy(towards ?? was.copy(at[mid]).sub(at[top]));
    pole.addScaledVector(way, -pole.dot(way));
    if (pole.lengthSq() < 1e-5) pole.set(0.3, -1, -0.1);
    const bent = joint(at[top], to, gaps[mid].length(), gaps[end].length(), pole);
    was.copy(gaps[mid]).applyQuaternion(all.turns[top]).normalize();
    way.copy(bent).sub(at[top]).normalize();
    all.turns[top].premultiply(q.setFromUnitVectors(was, way));
    was.copy(gaps[end]).applyQuaternion(all.turns[mid]).normalize();
    way.copy(to).sub(bent).normalize();
    all.turns[mid].premultiply(q.setFromUnitVectors(was, way));
    for (const k of [mid, end]) at[k].copy(gaps[k]).applyQuaternion(all.turns[above[k]]).add(at[above[k]]);
  };
  const pose = ({ out, aim, load, stand, loads, shots, t, aside, tilt, sways, pump, lift = 0, walk }: Now): void => {
    const raised = eased(aim),
      loading = eased(load),
      still = eased(stand),
      had = eased(out / REACHES),
      drawn = (out - REACHES) / (1 - REACHES),
      moving = walk.a[3] > 0 ? walk.a : walk.b,
      x = moving === walk.a ? walk.x : walk.y,
      beat = moving[3] > 0 ? x / moving[1] - lead(moving) : 0,
      breath = t * fps,
      stands = still * raised * (1 - (walk.jump?.share ?? 0));
    if (walk.jump) {
      const { turns, hips } = walk.jump;
      all.turns.forEach((to, k) => to.copy(turns[k]));
      all.hips.copy(hips);
    } else walked(all, walk);
    for (let k = 0; k < n; k += 1) if (isLeg[k] || k === pelvis) legs.turns[k].copy(all.turns[k]);
    legs.hips.copy(all.hips);
    if (had > 0) {
      act(one, "low", beat * acts.low[1], true);
      if (still > 0) mix(one, act(two, "rest", breath, true), still);
      if (drawn < 1)
        mix(one, act(two, "draw", Math.max(0, drawn) * (acts.draw[1] - 1), false), 1 - eased((drawn - 0.75) * 4));
      const turned = Math.abs(aside),
        glance = Math.max(-GLANCE, Math.min(GLANCE, aside)) * (1 - eased((turned - 2.1) / 0.8));
      one.turns.forEach((to, k) => {
        if (isLeg[k] || k === pelvis) return;
        const share = isHead[k] ? 1 : chain.includes(k) ? (FOLLOWS * (chain.indexOf(k) + 1)) / SPINE : FOLLOWS;
        if (isHead[k]) to.premultiply(pitch.setFromAxisAngle(LEFT, -tilt * 0.6));
        to.premultiply(yaw.setFromAxisAngle(UP, glance * share));
      });
      all.left.copy(one.left);
      all.roll.copy(one.roll);
      mix(all, one, had);
      all.left.copy(one.left);
      all.roll.copy(one.roll);
    }
    if (raised > 0) {
      act(one, "aim", 0, true);
      if (sways > 0) mix(one, act(two, "aim", breath, true), sways);
      if (still < 1) mix(one, act(two, "steps", beat * acts.steps[1], true), 1 - still);
      for (const s of shots) {
        const age = (t - s.at) * fps;
        if (age < 0 || age >= acts.shoot[1] - 1) continue;
        act(extra, "shoot", age, false);
        one.turns.forEach((to, k) => {
          if (!isLeg[k]) to.premultiply(bend.identity().slerp(extra.turns[k], s.much));
        });
      }
      faces(one, aside, tilt, 1, 0.5, 0.9);
      mix(all, one, raised);
    }
    if (loading > 0) {
      act(one, "reload", loads * (acts.reload[1] - 1), false);
      faces(one, aside, tilt, 0.35, 0.3, 0.5);
      mix(all, one, loading);
    }
    /** The legs are those of his walk, and standing with the gun up those of the man who stood there. */
    bend.copy(all.turns[pelvis]).invert();
    legs.turns[pelvis].premultiply(yaw.setFromAxisAngle(UP, aside * TWIST * raised));
    if (stands > 0) act(two, "aim", 0, true);
    for (let k = 0; k < n; k += 1) if (isLeg[k]) all.turns[k].copy(legs.turns[k]).slerp(two.turns[k], stands);
    turn.copy(legs.turns[pelvis]).slerp(all.turns[pelvis], stands);
    all.turns[pelvis].copy(turn);
    turn.multiply(bend);
    chain.forEach((k, i) => {
      q.copy(turn).multiply(all.turns[k]);
      all.turns[k].copy(q.slerp(all.turns[k], (i + 1) / SPINE));
    });
    all.hips.copy(legs.hips);
    if (stands > 0) all.hips.lerp(two.hips, stands);
    chained();
    gun.copy(all.turns[right]).multiply(hold);
    hand.copy(grip).applyQuaternion(all.turns[right]).add(at[right]);
    if (had <= 0) return;
    /** The left hand finds its place on the gun, whatever has been mixed above it. */
    all.left.z -= pump * (1 - loading);
    all.left.y += lift * (1 - loading);
    goal.copy(all.left).applyQuaternion(gun).add(hand);
    goal.lerpVectors(at[wrist], goal, had);
    reaches(shoulder, elbow, wrist, goal, null);
    all.turns[wrist].slerp(q.copy(gun).multiply(all.roll), had);
  };
  const facing = new Quaternion(),
    away = new Quaternion(),
    aims = new Quaternion(),
    rests = new Quaternion(),
    left = new Vector3(),
    leftTurn = new Quaternion(),
    reached = new Vector3(),
    rightTurn = new Quaternion(),
    dir = new Vector3(),
    side = new Vector3(),
    over = new Vector3(),
    basis = new Matrix4(),
    spot = new Vector3(),
    three = new Vector3();
  const sees = (into: Quaternion, to: Vector3): Quaternion => {
    side.crossVectors(UP, to);
    if (side.lengthSq() < 1e-6) side.copy(LEFT);
    side.normalize();
    over.crossVectors(to, side);
    return into.setFromRotationMatrix(basis.makeBasis(side, over, to));
  };
  /** On a ride: whatever it makes of him stays, and only the right arm leaves it for the gun. `cells` are his bones, twelve numbers each, and are written over; `look` is where he looks, in the space of his figure. */
  const astride = (
    cells: Float32Array,
    look: Vector3,
    { out, aim, load, loads, shots, t }: Pick<Now, "out" | "aim" | "load" | "loads" | "shots" | "t">,
  ): void => {
    const raised = eased(aim),
      loading = eased(load),
      had = eased(out / REACHES),
      drawn = eased((out - REACHES) / (1 - REACHES));
    for (let k = 0; k < n; k += 1) {
      const c = cells.subarray(k * 12, k * 12 + 12);
      m.set(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9], c[10], c[11], 0, 0, 0, 1);
      all.turns[k].setFromRotationMatrix(m).normalize();
      at[k].copy(rest[k]).applyMatrix4(m);
    }
    left.copy(at[wrist]);
    leftTurn.copy(all.turns[wrist]);
    reached.copy(at[right]);
    rightTurn.copy(all.turns[right]);
    dir.set(0, 0, 1).applyQuaternion(all.turns[chest]);
    const ahead = Math.atan2(dir.x, dir.z),
      aside = Math.atan2(look.x, look.z) - ahead,
      wrapped = Math.atan2(Math.sin(aside), Math.cos(aside)),
      twist = Math.max(-LEANS, Math.min(LEANS, wrapped * 0.5)) * raised * (1 - loading * 0.5);
    for (let k = 0; k < n; k += 1)
      if (!isLeg[k] && k !== pelvis)
        all.turns[k].premultiply(
          yaw.setFromAxisAngle(UP, twist * (chain.includes(k) ? (chain.indexOf(k) + 1) / SPINE : 1)),
        );
    facing.setFromAxisAngle(UP, ahead + twist);
    away.copy(facing).invert();
    was.set(0, 0, 1).applyQuaternion(all.turns[head]).normalize();
    const turned = was.angleTo(look),
      glance = raised * Math.min(1, GLANCE / Math.max(turned, 1e-3));
    q.setFromUnitVectors(was, look);
    for (let k = 0; k < n; k += 1)
      if (isHead[k])
        all.turns[k].premultiply(bend.identity().slerp(q, glance * (bones[k].startsWith("neck") ? 0.5 : 1)));
    let jolt = 0;
    for (const s of shots) {
      const age = t - s.at;
      if (age < 0 || age * fps >= acts.shoot[1] - 1) continue;
      jolt += s.much * (age / JOLT) * Math.exp(1 - age / JOLT);
      act(extra, "shoot", age * fps, false);
      extra.turns.forEach((to, k) => {
        if (!isLeg[k] && !isArm[k] && k !== pelvis)
          all.turns[k].premultiply(
            bend
              .identity()
              .slerp(to, s.much * 0.7)
              .multiply(away)
              .premultiply(facing),
          );
      });
    }
    all.hips.copy(at[pelvis]);
    chained();
    /** From the belt to beside his leg, and from there to the end of his arm. */
    const long = gaps[fore].length() + gaps[right].length(),
      put = (x: number, y: number, z: number): Vector3 => three.set(x, y, z).applyQuaternion(facing);
    spot
      .copy(at[pelvis])
      .add(put(-0.19, 0.02, 0.02))
      .lerp(put(-0.08, -0.84 * long, 0.25 * long).add(at[high]), drawn);
    goal
      .copy(put(0.05, 0.05, 0))
      .add(at[high])
      .addScaledVector(look, STRAIGHT * long - 0.06 * jolt);
    spot.lerp(goal, raised);
    sees(rests, dir.copy(put(-0.12, -0.86, 0.5)).normalize());
    sees(aims, look);
    aims.multiply(q.setFromAxisAngle(LEFT, -0.16 * jolt));
    rests.slerp(aims, raised).multiply(q.copy(hold).invert());
    spot.sub(three.copy(grip).applyQuaternion(rests));
    spot.lerpVectors(reached, spot, had);
    reaches(high, fore, right, spot, put(-0.5, -0.1 - 0.9 * raised, -1 + 0.85 * raised));
    all.turns[right].copy(rightTurn).slerp(rests, had);
    if (loading > 0) {
      act(one, "reload", loads * (acts.reload[1] - 1), false);
      one.turns.forEach((to, k) => {
        if (isArm[k] || bones[k].startsWith("clavicle")) all.turns[k].slerp(q.copy(facing).multiply(to), loading);
      });
      chained();
    }
    gun.copy(all.turns[right]).multiply(hold);
    hand.copy(grip).applyQuaternion(all.turns[right]).add(at[right]);
    goal.copy(one.left).applyQuaternion(gun).add(hand);
    goal.lerpVectors(left, goal, loading);
    reaches(shoulder, elbow, wrist, goal, null);
    all.turns[wrist].copy(leftTurn);
    if (loading > 0) all.turns[wrist].slerp(q.copy(gun).multiply(one.roll), loading);
    for (let k = 0; k < n; k += 1) {
      const e = cell(k, m).elements;
      for (let r = 0; r < 3; r += 1)
        for (let c = 0; c < 4; c += 1) {
          const i = k * 12 + r * 4 + c;
          cells[i] += (e[c * 4 + r] - cells[i]) * had;
        }
    }
  };
  const cell = (k: number, into: Matrix4): Matrix4 =>
    into
      .makeRotationFromQuaternion(all.turns[k])
      .setPosition(p.copy(rest[k]).applyQuaternion(all.turns[k]).negate().add(at[k]));
  return {
    pose,
    astride,
    cell,
    at,
    /** The bones as the figure wants them, twelve numbers each. */
    cells: (into: Uint16Array): void => {
      for (let k = 0; k < n; k += 1) {
        const e = cell(k, m).elements;
        for (let row = 0; row < 3; row += 1)
          for (let c = 0; c < 4; c += 1) into[k * 12 + row * 4 + c] = DataUtils.toHalfFloat(e[c * 4 + row]);
      }
    },
    /** Where the gun is, from the ground under him. */
    gun: (into: Matrix4): Matrix4 => into.makeRotationFromQuaternion(gun).setPosition(hand),
  };
};
