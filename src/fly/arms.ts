import * as THREE from "three";
import { me as him } from "../core/core";
import type { Drawer } from "../player/cycle";
import { type Act, figure } from "../player/figure";
import { MINE } from "../people/mine";
import { EYE, headless } from "../player/headless.ts";
import type { Flyer } from "./flight.ts";
import { cape } from "./cape.ts";
import { type Held, type Limbs, limbs, spring } from "./limbs.ts";
import { CROUCH, leans, nearer, OFF, shares, type Stance, STANCES } from "./stage.ts";

const ONLY: Act = [0, 1, 0, 0],
  MIDDLE = 0.95,
  SWAY = 0.06,
  DRAGS = 0.17,
  PUSHES = 0.0045,
  MOST = 0.6,
  BENDS = 0.03,
  /** How far his knees bend while he falls flat. */ BOWS = 1.05,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  SPINE = ["spine_01", "spine_02", "spine_03", "spine_04", "spine_05"];
/** Nothing but himself. The stances are mixed by speed, climb, brake and stage; the legs and the loose arm hang behind on springs. */
export const arms = async (scene: THREE.Scene, row: Flyer): Promise<Drawer> => {
  const about: Limbs & { hands: [number, number, number][]; stances: Record<Stance, Held> } = await fetch(
    "/models/folk/me-stances-3.json",
  ).then((r) => {
    if (!r.ok) throw new Error(`me-stances-3.json ${r.status}`);
    return r.json();
  });
  const held = limbs(about),
    floor = { value: 0 },
    me = await figure(MINE.body, about.bones.length, 1, floor, held.cells, false, true),
    all = new THREE.Group(),
    body = new THREE.Group(),
    share = shares({ ahead: 0, rise: 0, slows: 0, over: 9, falls: false, stage: null, clock: 0 });
  me.feel.uHands.value = about.hands.map((p) => new THREE.Vector3(...p));
  me.whole.rotation.y = Math.PI / 2;
  me.whole.position.y = -MIDDLE;
  body.add(me.whole);
  all.add(body);
  all.name = "flying";
  all.visible = false;
  scene.add(all);
  const cloth = cape(scene),
    chest = about.bones.indexOf("spine_05"),
    left = new THREE.Vector3(),
    right = new THREE.Vector3();
  const lean = spring(8, 0.78),
    leg = spring(8.5, 0.42),
    shin = spring(6.5, 0.4),
    arm = spring(7, 0.45),
    turned = new THREE.Vector3(),
    pushed = new THREE.Vector3(),
    goal = new THREE.Vector3(),
    v = new THREE.Vector3(),
    was = new THREE.Vector3(),
    before = new THREE.Quaternion(),
    now = new THREE.Quaternion(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    ahead = new THREE.Vector3(1, 0, 0),
    across = new THREE.Vector3(0, 0, 1),
    own = new THREE.Quaternion().setFromAxisAngle(up, -Math.PI / 2);
  const add = (bone: string, x: number, y: number, z: number): void => {
    held.nudge(bone).set(x, y, z);
  };
  const [skin, shade] = me.whole.children as [THREE.Mesh, THREE.Mesh],
    cuts = headless(about.bones),
    head = about.bones.indexOf("head"),
    joint = new THREE.Matrix4(),
    eye = new THREE.Vector3();
  let clock = 0,
    bows = 0,
    slows = 0,
    fresh = true,
    beat = 0,
    hangs = 1;
  return (dt, p) => {
    all.visible = p !== null && (!p.within || Boolean(p.sees));
    cloth.mesh.visible = false;
    if (!p) {
      fresh = true;
      return;
    }
    const { rise = 0, falls = false, stage = null, drop = null } = p,
      sky = drop?.act === "falls" ? 1 - 0.7 * Math.max(0, drop.pitch) : 0,
      ease = (rate: number) => (fresh ? 1 : 1 - Math.exp(-rate * dt)),
      c = Math.cos(p.face),
      s = Math.sin(p.face);
    clock += dt;
    bows += (sky - bows) * ease(5);
    v.set(c * p.ahead, rise, -s * p.ahead);
    if (fresh) {
      for (const n of STANCES) share[n] = Number(n === (stage?.act === "crouch" ? "stands" : "hovers"));
      was.copy(v);
      slows = 0;
      pushed.set(0, 0, 0);
      turned.set(0, 0, 0);
      for (const one of [lean, leg, shin, arm]) one.still();
    }
    if (dt) slows += ((Math.hypot(was.x, was.z) - Math.abs(p.ahead)) / dt - slows) * ease(9);
    floor.value = p.under(p.x, p.y);
    const over = p.z - floor.value,
      going = { ahead: p.ahead, rise, slows, over, falls, stage, clock, drop },
      want = shares(going, Boolean(p.sees)),
      sudden = drop ? 8 : stage && stage.act !== "off" ? 24 : falls ? 9 : stage ? 13 : 6;
    for (const n of STANCES) share[n] += (want[n] - share[n]) * (fresh && stage ? 0 : ease(sudden));
    const planted = stage?.act === "crouch" || stage?.act === "lands",
      idle = share.hovers + share.brakes * 0.5,
      fast = share.reaches + share.leads + share.spears + share.pierces,
      t = clock;
    if (planted) lean.still();
    else lean.step(goal.set(leans(going), 0, 0), dt);
    now
      .setFromAxisAngle(up, p.face)
      .multiply(q.setFromAxisAngle(ahead, planted ? 0 : p.lean + Math.sin(t * 0.83) * 0.035 * idle))
      .multiply(q.setFromAxisAngle(across, -lean.at.x + Math.sin(t * 1.07 + 1) * 0.03 * idle))
      .multiply(q.setFromAxisAngle(up, Math.sin(t * 0.61) * 0.07 * idle));
    if (dt && !fresh) {
      q.copy(before).invert().multiply(now);
      const angle = 2 * Math.acos(Math.min(1, Math.abs(q.w))),
        sine = Math.sqrt(Math.max(1e-12, 1 - q.w * q.w));
      goal
        .set(q.x, q.y, q.z)
        .multiplyScalar(((q.w < 0 ? -1 : 1) * angle) / sine / dt)
        .applyQuaternion(own);
      turned.lerp(goal, ease(14));
      goal.copy(v).sub(was).divideScalar(dt).applyQuaternion(q.copy(now).invert()).applyQuaternion(own);
      pushed.lerp(goal, ease(12));
    }
    before.copy(now);
    was.copy(v);
    /** What hangs stays behind: against the turn of the body, and against the push along his chest or his side. */
    goal
      .set(pushed.z * PUSHES - turned.x * DRAGS, -turned.y * DRAGS, -pushed.x * PUSHES - turned.z * DRAGS)
      .clampLength(0, planted ? 0 : MOST);
    leg.step(goal, dt);
    shin.step(leg.at, dt);
    arm.step(goal, dt);
    const flex = Math.max(0, shin.at.x - leg.at.x) * 1.5 + Math.max(0, leg.at.x) * 0.35,
      gust = Math.min(1, Math.hypot(p.ahead, rise) / 80),
      shakes = gust * gust * 0.016,
      loose = 1 - share.spears - share.pierces;
    for (const [side, sign] of SIDES) {
      const own = side === "r" ? 1 - fast : loose * (1 - 0.35 * (share.reaches + share.leads));
      add(
        `thigh_${side}`,
        leg.at.x + Math.sin(t * 1.21 + sign) * SWAY * idle + Math.sin(t * 27 + sign * 2) * shakes,
        leg.at.y * 0.4,
        leg.at.z + sign * Math.sin(t * 0.9 + 1) * SWAY * 0.5 * idle,
      );
      add(
        `calf_${side}`,
        flex +
          BOWS * bows +
          (0.5 + 0.5 * Math.sin(t * 1.21 + sign - 0.9)) * SWAY * 1.6 * idle +
          Math.sin(t * 27 + sign * 2 - 1.2) * shakes * 1.6,
        0,
        (shin.at.z - leg.at.z) * 0.5,
      );
      add(`foot_${side}`, Math.sin(t * 1.21 + sign - 1.6) * SWAY * idle, 0, 0);
      add(
        `upperarm_${side}`,
        (arm.at.x * 0.7 + Math.sin(t * 1.05 + sign * 0.7) * SWAY * idle + Math.sin(t * 31 + sign) * shakes * 0.6) * own,
        0,
        (arm.at.z * 0.7 + sign * (0.03 + Math.sin(t * 0.77) * 0.05) * idle) * own,
      );
      add(`lowerarm_${side}`, -(0.5 + 0.5 * Math.sin(t * 1.05 + sign * 0.7 - 0.8)) * SWAY * 1.5 * idle * own, 0, 0);
    }
    for (const bone of SPINE)
      add(
        bone,
        THREE.MathUtils.clamp(turned.x * BENDS, -0.07, 0.07) + Math.sin(t * 1.05) * 0.006 * idle,
        0,
        THREE.MathUtils.clamp(turned.z * BENDS, -0.07, 0.07),
      );
    add(
      "head",
      THREE.MathUtils.clamp(turned.x * 0.12, -0.25, 0.25) - Math.sin(t * 1.05) * 0.02 * idle,
      THREE.MathUtils.clamp(turned.y * 0.12, -0.3, 0.3),
      THREE.MathUtils.clamp(turned.z * 0.14, -0.35, 0.35),
    );
    held.mix(share);
    me.fresh();
    me.feel.uFists.value.set(...held.fists);
    beat = (beat + dt * (9 + 44 * gust)) % (Math.PI * 200);
    me.feel.uGust.value.set(planted ? 0 : 0.12 + 0.88 * gust, beat);
    const tall =
      stage?.act === "off"
        ? Math.sin(Math.min(1, stage.t / OFF) * Math.PI) * 0.09
        : stage?.act === "crouch"
          ? -0.03 * Math.min(1, stage.t / CROUCH)
          : 0;
    body.scale.set(1 - tall * 0.45, 1 + tall, 1 - tall * 0.45);
    all.position.set(p.x, p.z + MIDDLE + (planted ? 0 : Math.sin(t * 1.35) * row.hover * idle), -p.y);
    all.quaternion.copy(now);
    me.play(ONLY, 0);
    shade.visible = !p.sees;
    cuts(skin, p.sees ? (p.holds ? "armless" : "headless") : "whole");
    hangs += (Number(!planted) - hangs) * ease(12);
    all.scale.setScalar(p.sees ? 1 + (nearer(him.lift) - 1) * hangs : 1);
    if (p.sees) {
      /** His eyes are where the camera is. On the ground his feet stay down, whatever the height of the camera. */
      all.updateWorldMatrix(false, true);
      eye.copy(EYE).applyMatrix4(me.joint(head, joint)).applyMatrix4(me.whole.matrixWorld).sub(p.sees);
      all.position.x -= eye.x;
      all.position.y -= eye.y * hangs;
      all.position.z -= eye.z;
    }
    if (!p.sees && me.hero()) {
      all.updateWorldMatrix(false, true);
      joint.copy(me.joint(chest, joint)).premultiply(me.whole.matrixWorld);
      cloth.hangs(
        left.set(0.17, 1.485, -0.085).applyMatrix4(joint),
        right.set(-0.17, 1.485, -0.085).applyMatrix4(joint),
        goal.set(0, 0, -1).transformDirection(joint),
        v,
        dt,
        fresh,
      );
    }
    fresh = false;
  };
};
