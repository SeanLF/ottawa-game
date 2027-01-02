import * as THREE from "three";
import { me, uni, wrap } from "../../base/core/runtime-globals.ts";
import { carried } from "./carried.ts";
import { REACH } from "./crowd-limits.ts";
import type { CrowdState } from "./crowd-state.ts";
import { gaze, sight } from "./gaze.ts";
import { COLOURS } from "./habits.ts";
import type { Company } from "./instanced-people.ts";
import { CHEST, HEAD, SEAT } from "./parents.ts";
import type { Dog, Part, Person, World } from "./person.ts";
import { leansOn, palmAct, placed } from "./prop-placement.ts";
import type { Prop } from "./props.ts";
import { may } from "./walkability.ts";
import { beside, keepUp } from "./walking-together.ts";

const BOLT = 5;

interface Needs {
  all: Company["all"];
  chance: () => number;
  draw: Company;
  world: World;
  settle: (p: { x: number; y: number; z: number; face: number }, dt: number) => void;
}

export const carriedGoodsAndDogs = (state: CrowdState, needs: Needs) => {
  const { all, chance, draw, world, settle } = needs;
  const palm = new THREE.Vector3(),
    root = new THREE.Matrix4(),
    held = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    tilt = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    size = new THREE.Vector3(),
    at = new THREE.Vector3(),
    hand = new THREE.Vector3(),
    collar = new THREE.Vector3(),
    ahead = new THREE.Vector3(0, 0, 1),
    tint = Object.fromEntries(Object.entries(COLOURS).map(([k, l]) => [k, l.map((c) => new THREE.Color(c))]));
  const pocket = new THREE.Matrix4();
  const heel = (p: Person, part: Part, dt: number) => {
    if (!state.pack || !part.does.dog) return;
    const still = !p.pace,
      [side, back] = still ? [-0.7, -0.55] : [-0.5, -0.95],
      [x, y] = beside(p, side, back),
      d = (part.dog ??= {
        x,
        y,
        z: p.z,
        face: p.face + (still ? chance() * 5 : 0),
        breed: Math.floor(chance() * state.pack.breeds.length),
        own: Math.floor(chance() * 4096),
        size: 0.85 + chance() * 0.3,
        act: still ? (chance() < 0.7 ? "sniff" : "stand") : p.pace > 1.8 ? "run" : "walk",
      }),
      { id, neck } = state.pack.breeds[d.breed],
      coats = tint[id];
    if (!still) {
      d.act = (part.told?.pace ?? p.pace) > 1.8 ? "run" : "walk";
      Object.assign(
        d,
        keepUp(d, p, side, back, dt, (a, b) => !world.solid(a, b) && may(world, a, b, d.z, d)),
      );
      settle(d, dt);
    }
    root.compose(at.set(d.x, d.z, -d.y), turn.setFromAxisAngle(up, d.face + Math.PI / 2), size.setScalar(d.size));
    state.pack.put(d.breed, root, { act: d.act, pace: p.pace, phase: d.own / 4096 }, coats[d.own % coats.length]);
    if (!state.goods || Math.hypot(p.x - me.x, p.y - me.y) > 45 || !draw.palm(p.kind, false, p.act, palm)) return;
    hand
      .copy(palm)
      .applyMatrix4(
        held.compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size)),
      );
    collar.fromArray(neck[d.act]).applyMatrix4(root).sub(hand);
    const far = collar.length();
    turn.setFromUnitVectors(ahead, collar.divideScalar(far || 1));
    state.goods.put("leash", held.compose(hand, turn, size.set(1, 0.12, far)), tint.leash[d.own % tint.leash.length]);
  };
  const beds = (p: Person, shown: string): void => {
    if (!state.goods) return;
    const lies = shown === "sleeps";
    root.compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size));
    state.goods.put(
      "bedroll",
      held.compose(at.set(0, 0, lies ? -0.4 : 0), tilt.identity(), size.set(1, 1, lies ? 1.42 : 1)).premultiply(root),
      tint.bedroll[p.own % tint.bedroll.length],
    );
    if (!lies)
      state.goods.put(
        "cup",
        held.compose(at.set(0.42, 0.042, 0.62), tilt.identity(), size.setScalar(1)).premultiply(root),
        tint.cup[p.own % tint.cup.length],
      );
  };
  const carry = (p: Person, { shown, rolled, does, told }: Part) => {
    const thing = carried({ shown, carry: does.carry, told });
    if (!state.goods || !thing || Math.hypot(p.x - me.x, p.y - me.y) > 90) return;
    if (thing === "bedroll") {
      beds(p, shown);
      return;
    }
    const { acts } = all[p.kind];
    if (thing === "cane" && !leansOn(thing, p.act, acts)) return;
    if (!draw.palm(p.kind, true, palmAct(thing, p.act, acts), palm)) return;
    root.compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size));
    if (!placed({ thing, act: p.act, acts, palm, root, size: p.size, time: uni.uT.value, target: held })) return;
    state.goods.put(thing as Prop, held, tint[thing][p.own % tint[thing].length], thing === "pram" ? rolled : 0);
  };
  const hangs = (p: Person, high: number, face: number): void => {
    const row =
      state.goods && Math.hypot(p.x - me.x, p.y - me.y) < 110
        ? state.goods.rowOf(all[p.kind].id, draw.coated(p.kind))
        : -1;
    if (!state.goods || row < 0 || !draw.bone(p.kind, state.goods.bone, p.act, pocket)) return;
    state.goods.put(
      "pack",
      root
        .compose(at.set(p.x, p.z + high, -p.y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(p.size))
        .multiply(pocket),
      tint.pack[p.own % tint.pack.length],
      row,
    );
  };
  const perches = (p: Person, part: Part, lead: Person, dt: number): void => {
    const neck = draw.neck(lead.kind),
      now = draw.bone(lead.kind, CHEST, lead.act, pocket);
    p.x = lead.x;
    p.y = lead.y;
    p.z = lead.z;
    p.face = lead.face;
    p.way = lead.way;
    p.forth = lead.forth;
    p.s = lead.s;
    part.here = state.frame;
    part.look += (gaze(uni.uT.value, p.own, me.lift < 3 ? sight(p, me) : null, null) - part.look) * Math.min(1, dt * 5);
    if (!neck || !now) return;
    root
      .compose(
        at.set(lead.x, lead.z, -lead.y),
        turn.setFromAxisAngle(up, lead.face + Math.PI / 2),
        size.setScalar(lead.size),
      )
      .multiply(now)
      .multiply(
        held.compose(
          at.set(neck[0] + SEAT[0], neck[1] + SEAT[1], neck[2] + SEAT[2]),
          tilt.identity(),
          size.setScalar(p.size / lead.size),
        ),
      );
    draw.set(p.kind, p.x, p.y, root, p.act, p.own, false, part.look, 0, null, false);
  };
  const hears = (p: Person, high: number, face: number, look: number): void => {
    const neck = draw.neck(p.kind),
      skull = draw.skull(p.kind);
    if (
      !state.goods ||
      !neck ||
      !skull ||
      draw.coated(p.kind) ||
      Math.hypot(p.x - me.x, p.y - me.y) > 60 ||
      !draw.bone(p.kind, HEAD, p.act, pocket)
    )
      return;
    const [x, y, z] = skull.size;
    hand.fromArray(neck).applyMatrix4(pocket);
    root
      .compose(at.set(p.x, p.z + high, -p.y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(p.size))
      .multiply(held.makeTranslation(hand))
      .multiply(held.makeRotationY(look))
      .multiply(held.makeTranslation(hand.negate()))
      .multiply(pocket)
      .multiply(
        held.compose(
          at.fromArray(neck).add(hand.fromArray(skull.at)),
          tilt.identity(),
          size.set(x / 0.085, y / 0.085, z / 0.1),
        ),
      );
    state.goods.put("headphones", root, tint.headphones[p.own % tint.headphones.length]);
  };
  const roam = (d: Dog, dt: number): void => {
    if (!state.pack) return;
    const order = state.rule?.pet?.(d),
      pace = order ? (order.pace ?? 0) : BOLT,
      from = d.from ?? me,
      goal = order?.to ? Math.atan2(order.to[1], order.to[0]) : order ? d.face : Math.atan2(d.y - from.y, d.x - from.x);
    if (order?.gone || Math.hypot(d.x - me.x, d.y - me.y) > (order ? REACH : 70)) {
      state.strays.delete(d);
      return;
    }
    const open = (q: number) =>
        !world.solid(d.x + Math.cos(q), d.y + Math.sin(q)) && may(world, d.x + Math.cos(q), d.y + Math.sin(q), d.z, d),
      turned = order ? goal : [0, 0.6, -0.6, 1.3, -1.3].map((q) => goal + q).find(open);
    if (pace && turned !== undefined) {
      const off = wrap(turned - d.face),
        most = 6 * dt;
      d.face += Math.max(-most, Math.min(most, off));
      const go = pace * dt * (Math.abs(off) > 1.2 ? 0.35 : 1),
        x = d.x + Math.cos(d.face) * go,
        y = d.y + Math.sin(d.face) * go;
      if (may(world, x, y, d.z, d) && (!world.solid(x, y) || world.solid(d.x, d.y))) {
        d.x = x;
        d.y = y;
      }
    }
    settle(d, dt);
    root.compose(at.set(d.x, d.z, -d.y), turn.setFromAxisAngle(up, d.face + Math.PI / 2), size.setScalar(d.size));
    state.pack.put(
      d.breed,
      root,
      { act: order?.act ?? "run", pace, phase: d.own / 4096, since: order?.since, back: order?.back, ill: order?.ill },
      tint[state.pack.breeds[d.breed].id][d.own % tint[state.pack.breeds[d.breed].id].length],
    );
  };
  const rest = (): void => {
    draw.begin();
    state.goods?.begin();
    state.pack?.begin();
  };
  return { heel, carry, hangs, perches, hears, roam, rest };
};
