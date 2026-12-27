import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core/core";
import type { Riding } from "../player/cycle";
import { tinted } from "../rides/parts";
import { spread } from "./chute.ts";
import { eased, solid } from "./parts";

const CELLS = 9,
  SPAN = 7.6,
  CHORD = 2.9,
  REACH = 6.2,
  SHOULDERS = 1.42,
  TOP = SHOULDERS + REACH,
  RED = 0xc4232b,
  WHITE = 0xf1eee6,
  CORD = 0x6d6f72,
  ACROSS = 5,
  ALONG = 9,
  FALLS = 1.5,
  STAYS = 14,
  SINKS = 1.2,
  DEEP = 400,
  TIPS = SPAN / 2 / REACH;
/** The upper side of a wing: thickest a third of the way back, closed at the tail. */
const thick = (k: number): number => 0.46 * Math.sqrt(Math.min(1, k * 5 + 0.25)) * (1 - k ** 1.7);
/** Where a point of the wing lies: `k` from nose to tail, `a` the angle from the middle, `up` over the lower side. The highest line of the arc is at 0. */
const place = (k: number, a: number, up: number): [number, number, number] => {
  const r = REACH + up,
    x = CHORD * (0.38 - k);
  return [x, r * Math.cos(a) - REACH - k * k * 0.32, r * Math.sin(a)];
};
/** One of the nine cells: an upper and a lower side that belly out between their seams, open at the nose. */
const cell = (n: number): THREE.BufferGeometry => {
  const from = -TIPS + (2 * TIPS * n) / CELLS,
    wide = (2 * TIPS) / CELLS,
    at: number[] = [],
    index: number[] = [];
  for (const top of [true, false]) {
    const first = at.length / 3;
    for (let i = 0; i <= ALONG; i += 1)
      for (let j = 0; j <= ACROSS; j += 1) {
        const k = i / ALONG,
          s = j / ACROSS,
          belly = Math.sin(Math.PI * s) * (1 - k * 0.6);
        at.push(...place(k, from + wide * s, top ? thick(k) + 0.13 * belly : -0.05 * belly));
      }
    for (let i = 0; i < ALONG; i += 1)
      for (let j = 0; j < ACROSS; j += 1) {
        const p = first + i * (ACROSS + 1) + j,
          q = p + ACROSS + 1;
        index.push(...(top ? [p, q, p + 1, p + 1, q, q + 1] : [p, p + 1, q, p + 1, q + 1, q]));
      }
  }
  const g = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setIndex(index);
  g.computeVertexNormals();
  return tinted(g, n % 2 ? WHITE : RED);
};
/** From every seam three lines run to the straps on his shoulders. */
const cords = (): THREE.BufferGeometry => {
  const at: number[] = [];
  for (let n = 0; n <= CELLS; n += 1)
    for (const k of [0.06, 0.45, 0.88]) {
      const a = -TIPS + (2 * TIPS * n) / CELLS,
        [x, y, z] = place(k, a, 0);
      at.push(
        x,
        y + TOP,
        z,
        k < 0.5 ? 0.05 : -0.08,
        SHOULDERS + 0.5,
        Math.sign(a) * 0.24,
        k < 0.5 ? 0.05 : -0.08,
        SHOULDERS + 0.5,
        Math.sign(a) * 0.24,
        0,
        SHOULDERS,
        Math.sign(a) * 0.17,
      );
    }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
};
interface Wing {
  all: THREE.Group;
  cloth: THREE.Group;
  lines: THREE.LineSegments;
  floor: { value: number } /** Since he let go of it. */;
  cast: number;
  low: number;
}
/** The parachute over him, and the last one, which falls down behind him. */
export const canopy = (scene: THREE.Scene) => {
  let cloths: THREE.BufferGeometry | null = null,
    strings: THREE.BufferGeometry | null = null,
    his: Wing | null = null,
    old: Wing | null = null,
    bumps = 0;
  const up = new THREE.Vector3(0, 1, 0),
    side = new THREE.Vector3(0, 0, 1),
    ahead = new THREE.Vector3(1, 0, 0),
    nose = new THREE.Quaternion(),
    roll = new THREE.Quaternion();
  const made = (): Wing => {
    cloths ??= mergeGeometries(Array.from({ length: CELLS }, (_, n) => cell(n)));
    strings ??= cords();
    const floor = { value: 0 },
      all = new THREE.Group(),
      cloth = solid(cloths, floor, { roughness: 0.82 }),
      lines = new THREE.LineSegments(strings, new THREE.LineBasicMaterial({ color: CORD }));
    cloth.traverse((o) => {
      o.frustumCulled = false;
    });
    lines.frustumCulled = false;
    all.name = "parachute";
    all.add(cloth, lines);
    scene.add(all);
    return { all, cloth, lines, floor, cast: 0, low: 0 };
  };
  const falls = (w: Wing, dt: number): void => {
    w.cast += dt;
    const k = Math.min(1, w.cast / FALLS),
      lies = k * k * (3 - 2 * k),
      t = uni.uT.value,
      gone = Math.max(0, w.cast - STAYS) / SINKS;
    w.lines.visible = k < 0.6;
    w.lines.scale.set(1, 1 - 0.7 * lies, 1);
    w.cloth.position.set(-3.4 * lies, THREE.MathUtils.lerp(TOP, 0.32, lies), 0);
    w.cloth.scale.set(1 - 0.12 * lies, 1 - 0.86 * lies + 0.015 * Math.sin(t * 3.1) * lies, 1 + 0.1 * lies);
    w.cloth.rotation.z = 0.5 * Math.sin(Math.PI * k);
    w.all.position.y = w.low - gone * 1.2;
    w.all.visible = gone < 1;
  };
  return (dt: number, p: Pick<Riding, "x" | "y" | "z" | "face" | "lean" | "drop" | "under">): void => {
    const drop = p.drop ?? null,
      open = drop ? spread(drop) : 0;
    if (drop && !his) {
      his = old && old.cast > STAYS + SINKS ? old : made();
      if (his === old) old = null;
    }
    if (old) falls(old, dt);
    if (!his) return;
    if (!drop) {
      if (!open && his.cast < 0) {
        his.all.visible = false;
        return;
      }
      if (old) old.all.removeFromParent();
      old = his;
      his = null;
      Object.assign(old, { cast: 0, low: p.z });
      return;
    }
    const { all, cloth, lines, floor } = his,
      k = open < 1 ? 1 - (1 - open) ** 2 : 1,
      t = uni.uT.value;
    all.visible = lines.visible = true;
    /** While he still falls it is drawn deep under the street, so that it opens without a halt. */
    his.cast = open ? 0 : -1;
    bumps += ((open > 0 && open < 1 ? 1 : 0) - bumps) * eased(open < 1 ? 20 : 3, dt);
    all.position.set(p.x, p.z - (open ? 0 : DEEP), -p.y);
    all.quaternion
      .setFromAxisAngle(up, p.face)
      .multiply(nose.setFromAxisAngle(side, -0.12 * drop.pitch + 0.25 * bumps))
      .multiply(roll.setFromAxisAngle(ahead, p.lean));
    cloth.position.set(-1.2 * (1 - k), TOP * (0.72 + 0.28 * k), 0);
    cloth.rotation.z = 0;
    cloth.scale.set(
      0.35 + 0.65 * k,
      0.5 + 0.5 * k + 0.012 * Math.sin(t * 2.3),
      (0.1 + 0.9 * k) * (1 + 0.06 * bumps + 0.006 * Math.sin(t * 5.1)),
    );
    lines.scale.set(0.4 + 0.6 * k, 0.72 + 0.28 * k, 0.1 + 0.9 * k);
    floor.value = p.under(p.x, p.y);
  };
};
