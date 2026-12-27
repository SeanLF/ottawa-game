import * as THREE from "three";
import { company } from "../people/bodies";
import { uni } from "../core/core";
import type { Loose } from "../people/bolt.ts";
import { rowOf, type Wear, WORN } from "../people/clothes";
import { type Pace, pace, still } from "../rides/gaits.ts";
import { type Drawn, hideAt, hitch, rules } from "./drawn.ts";

/** The horse before a carriage and whoever sits on it. `fell`: 0 while the horse is in its shafts, 1 when they lie on the ground. */
export interface Team extends Loose {
  hide: Wear;
  points: number;
  gait: Pace;
  sits: { who: number; own: number }[];
  turn: number;
  fell: number;
  gone: boolean;
  beat: number;
}
const hex = (c: string): number => Number.parseInt(c.slice(1), 16),
  SHOWN = WORN.hat + WORN.boots,
  ALONG = -Math.PI / 2;
export const teams = async (scene: THREE.Scene) => {
  const town = await company(scene),
    kind = await town.beast("cart-horse"),
    { all, list } = town,
    { acts } = all[kind];
  await town.learn("driver-1");
  const long = { stand: acts.stand[3], walk: acts.walk[3], trot: acts.trot[3], gallop: acts.gallop[3] },
    /** Nobody in religious dress sits where he can take the reins. */ folks = list.flatMap(({ id }, k) =>
      rowOf(id).spared ? [] : [k],
    ),
    men = folks.filter((k) => list[k].id.startsWith("Male"));
  const seat = new THREE.Matrix4(),
    stands = new THREE.Matrix4(),
    move = new THREE.Matrix4(),
    act = [0, 1, 0, 0, 0, 1, 0, 0],
    sitting = [0, 1, 0, 0];
  const harness = (drawn: Drawn, chance: () => number): Team => {
    const { coat, mane, points } = hideAt(chance()),
      full = drawn.at.length > 1 && chance() > (drawn.alone ?? 0);
    return {
      kind,
      x: 0,
      y: 0,
      z: 0,
      face: 0,
      hide: [hex(coat), hex(mane), hex(rules.tack), SHOWN],
      points,
      gait: { ...still(), stride: chance() },
      sits: drawn.at.slice(0, full ? undefined : 1).map((_, k) => ({
        who: k ? folks[Math.floor(chance() * folks.length)] : men[Math.floor(chance() * men.length)],
        own: Math.floor(chance() * 4096),
      })),
      turn: 0,
      fell: 0,
      gone: false,
      beat: 0,
    };
  };
  /** `place` is the carriage as it stands on the road, `x` and `y` lead from the front axle to where the horse wants to be, `z` is the road under it. */
  const show = (
    t: Team,
    { horse, pin, floor, seat: far, at, aside = 0 }: Drawn,
    place: THREE.Matrix4,
    v: number,
    face: number,
    x: number,
    y: number,
    z: number,
    dt: number,
  ): void => {
    if (!t.gone) {
      const from = pin ?? 0;
      t.turn = pin === null ? 0 : hitch(t.turn, face, x, y, dt);
      pace(t.gait, v, dt, long, rules.blend);
      stands
        .copy(place)
        .multiply(move.makeRotationY(t.turn).setPosition(0, 0, from))
        .multiply(move.makeRotationY(ALONG).setPosition(aside, 0, horse - from));
      t.x = stands.elements[12];
      t.y = -stands.elements[14];
      t.z = z;
      t.face = face + t.turn;
      stands.elements[13] = z;
      const { now, was, mix, stride } = t.gait,
        next = acts[now],
        last = acts[was],
        rests = t.points * 7;
      act[0] = next[0];
      act[1] = next[1];
      act[2] = now === "stand" ? next[2] : 0;
      act[3] = now === "stand" ? rests : stride * next[1];
      act[4] = last[0];
      act[5] = last[1];
      act[6] = was === "stand" ? (uni.uT.value * last[2] + rests) % last[1] : stride * last[1];
      act[7] = 1 - mix * mix * (3 - 2 * mix);
      town.set(kind, t.x, t.y, stands, act, 0, false, 0, t.points, t.hide);
    }
    for (let k = 0; k < t.sits.length; k += 1) {
      const { who, own } = t.sits[k],
        [first, count, fps] = (k ? all[who].acts.sit : all[who].acts.drives) ?? all[who].acts.sit;
      sitting[0] = first;
      sitting[1] = count;
      sitting[2] = fps;
      sitting[3] = own % count;
      town.set(
        who,
        place.elements[12],
        -place.elements[14],
        seat.copy(place).multiply(move.makeTranslation(at[k], floor, far)),
        sitting,
        own,
        false,
        0,
        0,
        null,
        false,
      );
    }
  };
  /** The horse breaks out of the shafts: what runs off, and who sat there. */
  const loosen = (t: Team, way: number): { horse: Loose; people: string[] } => {
    t.gone = true;
    const people = t.sits.map(({ who }) => list[who].id);
    t.sits = [];
    return { horse: { kind, x: t.x, y: t.y, z: t.z, face: t.face, bolts: { since: uni.uT.value, way } }, people };
  };
  return { harness, show, loosen };
};
