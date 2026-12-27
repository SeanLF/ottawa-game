import * as THREE from "three";
import { me, uni } from "../core/core";
import { MINE } from "../people/mine.ts";
import { type Act, figure } from "../player/figure";
import { masked } from "../player/headless.ts";
import { MOVES } from "../player/gait.ts";
import { type Hold, hold as hands } from "../player/hold";
import type { Jumped } from "../player/jumper.ts";
import { astride, type Frame } from "./astride.ts";
import type { Swing } from "./blades.ts";
import { endsOf, gleams } from "./edge.ts";

interface Table {
  bones: string[] /** The rows of the bones that the swing moves; the rest walks. */;
  upper: number[];
  hips: [number, number, number];
  eye: [number, number, number];
  hands: [number, number, number][];
  acts: Record<`${"ready" | Swing}${"" | "-one"}`, [first: number, count: number, fps: number]>;
  meets: Record<Swing, number>;
  mounts: [number, number, number, number, number, number, number][];
}
const UPWARD = new THREE.Vector3(0, 1, 0),
  /** How far a lance dips, in radians, and how far a thrust carries it, in metres. */ DIPS = 0.17,
  THRUSTS = 0.5,
  /** How steep it stands at a walk, in radians. */ STANDS = 1.4;
const NAME = "me-swings-2",
  ONLY: Act = [0, 1, 0, 0],
  ARMS = /^(lowerarm|hand)/,
  SOFT = 0.1,
  /** For his own eyes the hands come up into the picture, and a little forward. */ LIFTS = new THREE.Vector3(
    0,
    0.2,
    0.06,
  ),
  none = new THREE.Vector3(),
  DAY = new THREE.Color(1, 1, 1),
  NIGHT = new THREE.Color(0.34, 0.5, 0.78);
const get = async (file: string): Promise<Response> => {
  const r = await fetch(`/models/folk/${file}`);
  if (!r.ok) throw new Error(`${file} ${r.status}`);
  return r;
};
const floats = (half: ArrayBuffer): Float32Array =>
  Float32Array.from(new Uint16Array(half), (v) => THREE.DataUtils.fromHalfFloat(v));
/** His body with something in his hands: his legs walk, and above the hips he holds it ready or swings it. `row` is the picture of the recorded swing, and may lie between two. */
export const body = async (
  scene: THREE.Scene,
  shape: THREE.BufferGeometry,
  look: THREE.Material,
  fists: readonly [left: number, right: number],
  /** On a ride: how far he thrusts it now, and how far it stands upright, both 0 to 1; else null. */ low: () => {
    thrust: number;
    stands: number;
  } | null = () => null,
) => {
  const [frame, table, own, walks] = await Promise.all([
    get("me-jumps-1.json").then((r) => r.json() as Promise<Frame>),
    get(`${NAME}.json`).then((r) => r.json() as Promise<Table>),
    get(`${NAME}.bones`)
      .then((r) => r.arrayBuffer())
      .then(floats),
    get(`${MOVES}.bones`)
      .then((r) => r.arrayBuffer())
      .then(floats),
  ]);
  const wide = table.bones.length * 12,
    many = table.upper.length * 12,
    hips = new THREE.Vector3(...table.hips),
    at = new THREE.Vector3(),
    other = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    next = new THREE.Quaternion(),
    one = new THREE.Vector3(1, 1, 1),
    mount = new THREE.Matrix4(),
    about = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const rides = astride(frame),
    sees = new THREE.Vector3(),
    back = new THREE.Matrix4(),
    moved = new THREE.Matrix4(),
    palms = table.hands.map((p) => new THREE.Vector3(...p)),
    where = new Map(table.upper.map((bone, k) => [bone, k]));
  let row = 0,
    was = 0,
    mixed = 1,
    busy = false;
  const make = async () => {
    const cells = new Uint16Array(wide),
      floor = { value: 0 },
      one = await figure(MINE.body, table.bones.length, 1, floor, cells);
    one.feel.uHands.value = palms;
    one.feel.uFists.value.set(fists[0], fists[1]);
    one.whole.visible = false;
    scene.add(one.whole);
    return { cells, floor, figure: one, hips: hips.clone() };
  };
  const lower = table.bones.flatMap((_, k) => (table.upper.includes(k) ? [] : [k]));
  /** Before his own eyes his legs are not drawn, but they stand at rest: the arms of another body are found from the hips. */
  const stands = (cells: Uint16Array): void => {
    const set = new THREE.Matrix4().makeTranslation(hips.clone().sub(at.fromArray(frame.rest))).elements;
    for (const bone of lower)
      for (let q = 0; q < 12; q += 1)
        cells[bone * 12 + q] = THREE.DataUtils.toHalfFloat(set[(q % 4) * 4 + Math.floor(q / 4)]);
  };
  const [far, near] = await Promise.all([make(), make()]),
    mesh = (name: string) => {
      const m = new THREE.Mesh(shape, look);
      Object.assign(m, { name, visible: false, frustumCulled: false, matrixAutoUpdate: false });
      scene.add(m);
      return m;
    },
    held = { far: mesh("held far"), near: mesh("held near") };
  stands(near.cells);
  const [skin, shade] = near.figure.whole.children as [
    THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>,
    THREE.Mesh,
  ];
  shade.visible = false;
  const shines = gleams(skin.material, endsOf(shape, 1));
  /** Only his arms: everything whose corners hang on an arm. The coat of the season brings another shape, so this is asked for each time. */
  const arms = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>(),
    cut = new WeakSet<THREE.BufferGeometry>(),
    limbs = new Set(table.bones.flatMap((n, k) => (ARMS.test(n) ? [k] : [])));
  const onlyArms = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const had = arms.get(g);
    if (had) return had;
    const joints = g.getAttribute("joints"),
      shares = g.getAttribute("shares"),
      index = g.index,
      keep: number[] = [],
      on = (v: number): boolean =>
        [0, 1, 2].reduce(
          (sum, q) => sum + (limbs.has(Math.round(joints.getComponent(v, q))) ? shares.getComponent(v, q) : 0),
          0,
        ) > 0.55,
      out = new THREE.BufferGeometry();
    for (let k = 0; k + 2 < (index?.count ?? joints.count); k += 3) {
      const t = [0, 1, 2].map((q) => index?.getX(k + q) ?? k + q);
      if (t.every(on)) keep.push(...t);
    }
    for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a);
    out.setIndex(keep);
    arms.set(g, out);
    cut.add(out);
    return out;
  };
  const pick = (r: number, k: number): number => {
      const low = Math.floor(r),
        f = r - low,
        high = Math.min(table.mounts.length - 1, low + 1);
      return own[low * many + k] * (1 - f) + own[high * many + k] * f;
    },
    now = (k: number): number => (mixed < 1 ? pick(was, k) * (1 - mixed) + pick(row, k) * mixed : pick(row, k));
  const upper = (into: Uint16Array, from: THREE.Vector3): void => {
    for (let b = 0; b < table.upper.length; b += 1)
      for (let q = 0; q < 12; q += 1) {
        const v = now(b * 12 + q);
        into[table.upper[b] * 12 + q] = THREE.DataUtils.toHalfFloat(
          q % 4 === 3 ? v + from.getComponent((q - 3) / 4) : v,
        );
      }
  };
  const mounted = (r: number, p: THREE.Vector3, q: THREE.Quaternion): void => {
    const low = Math.floor(r),
      a = table.mounts[low],
      b = table.mounts[Math.min(table.mounts.length - 1, low + 1)];
    p.set(a[0], a[1], a[2]).lerp(at.set(b[0], b[1], b[2]), r - low);
    q.set(a[3], a[4], a[5], a[6]).slerp(next.set(b[3], b[4], b[5], b[6]), r - low);
  };
  const point = new THREE.Vector3(),
    before = new THREE.Vector3(),
    swing = new THREE.Quaternion();
  const mounts = (from: THREE.Vector3): THREE.Matrix4 => {
    mounted(row, point, turn);
    if (mixed < 1) {
      mounted(was, before, swing);
      point.lerpVectors(before, point, mixed);
      turn.slerpQuaternions(swing, turn, mixed);
    }
    return mount.compose(point.add(from), turn, one);
  };
  const ahead = new THREE.Vector3(),
    over = new THREE.Vector3(),
    across = new THREE.Vector3(),
    base = new THREE.Matrix4();
  /** The hand stays where it is, and what it holds points where he looks and a little down, further ahead in a thrust; at a walk it stands upright. */
  const levels = (into: THREE.Matrix4): void => {
    const held = low();
    if (held === null) return;
    const { thrust, stands } = held,
      level = Math.max(-0.7, Math.min(0.15, me.tilt * 0.8 - DIPS)),
      down = level + (STANDS - level) * stands;
    ahead.set(Math.cos(me.look) * Math.cos(down), Math.sin(down), -Math.sin(me.look) * Math.cos(down));
    across.crossVectors(ahead, UPWARD).normalize();
    over.crossVectors(across, ahead);
    point.setFromMatrixPosition(into).addScaledVector(ahead, thrust * THRUSTS);
    into.copy(base.makeBasis(across, ahead, over)).setPosition(point);
  };
  const holds = (whole: THREE.Object3D, from: THREE.Vector3, into: THREE.Mesh): void => {
    whole.updateMatrixWorld();
    into.matrix.multiplyMatrices(whole.matrixWorld, mounts(from));
    levels(into.matrix);
  };
  /** The legs of a row of his walk, between two of them, and a second one that it goes over into. */
  const legs = (a: Act, x: number, b: Act, y: number, k: number): void => {
    const parts = (
      [
        [a, x, 1 - k],
        [b, y, k],
      ] as const
    )
      .flatMap(([act, t, share]) => {
        const low = Math.floor(t),
          f = t - low;
        return [
          [act[0] + (low % act[1]), (1 - f) * share],
          [act[0] + ((low + 1) % act[1]), f * share],
        ] as const;
      })
      .filter(([, share]) => share > 0);
    const cell = (bone: number, q: number): number =>
      parts.reduce((sum, [r, share]) => sum + walks[r * wide + bone * 12 + q] * share, 0);
    for (const bone of lower)
      for (let q = 0; q < 12; q += 1) far.cells[bone * 12 + q] = THREE.DataUtils.toHalfFloat(cell(bone, q));
    far.hips.set(
      ...([0, 1, 2].map(
        (r) => cell(0, r * 4) * hips.x + cell(0, r * 4 + 1) * hips.y + cell(0, r * 4 + 2) * hips.z + cell(0, r * 4 + 3),
      ) as [number, number, number]),
    );
  };
  /** In a jump his legs and hips are those of the jump, and his arms stay on what he holds. */
  const leaps = ({ cells, hips: at }: Jumped): void => {
    for (const bone of lower)
      for (let q = 0; q < 12; q += 1) far.cells[bone * 12 + q] = THREE.DataUtils.toHalfFloat(cells[bone * 12 + q]);
    far.hips.copy(at);
  };
  const hold: Hold = {
    figure: {
      ...far.figure,
      play: (a, x, b = a, y = x, k = 0, jump = null) => {
        if (jump) leaps(jump);
        else legs(a, x, b, y, k);
        upper(far.cells, far.hips);
        far.figure.fresh();
        far.figure.play(ONLY, 0);
      },
    },
    floor: far.floor,
    /** On a ride his eyes go back to the road between two blows. */ aims: () => hands.mount === null || busy,
    swings: true,
    rides: (whole, cells, feel) => {
      whole.updateWorldMatrix(true, false);
      sees.set(Math.cos(me.look), 0, -Math.sin(me.look)).transformDirection(back.copy(whole.matrixWorld).invert());
      rides(
        cells,
        (bone, into) => {
          const k = (where.get(bone) ?? 0) * 12,
            c = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((q) => now(k + q));
          return into.set(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9], c[10], c[11], 0, 0, 0, 1);
        },
        sees,
        moved,
      );
      feel.uHands.value = palms;
      feel.uFists.value.y = fists[1];
      held.far.visible = true;
      held.far.matrix.multiplyMatrices(whole.matrixWorld, moved).multiply(mounts(none));
      levels(held.far.matrix);
      return true;
    },
    carry: () => {
      held.far.visible = far.figure.whole.visible;
      if (held.far.visible) holds(far.figure.whole, far.hips, held.far);
    },
  };
  return {
    hold,
    table,
    all: [far.figure.whole, near.figure.whole, held.far, held.near],
    /** The picture he stands in now. Where the swing begins somewhere else, both are mixed for a moment. */
    pose: (now: number, dt: number, jumps: boolean, swings: boolean): void => {
      busy = swings;
      if (jumps) {
        was = mixed < 1 ? was : row;
        mixed = 0;
      }
      mixed = Math.min(1, mixed + dt / SOFT);
      row = now;
    },
    /** What he sees of it himself: his arms from the place of his eyes. */
    first: (camera: THREE.Camera, on: boolean, step: number, go: number): void => {
      near.figure.whole.visible = held.near.visible = on;
      if (!on) return;
      upper(near.cells, near.hips);
      near.figure.fresh();
      near.figure.play(ONLY, 0);
      skin.material.color.copy(DAY).lerp(NIGHT, uni.uNight.value);
      if (!cut.has(skin.geometry)) skin.geometry = onlyArms(skin.geometry);
      masked(skin, false);
      const { whole } = near.figure;
      whole.quaternion.copy(camera.quaternion).multiply(about);
      other
        .set(...table.eye)
        .negate()
        .add(LIFTS);
      other.x += Math.sin(step) * 0.01 * go;
      other.y -= Math.abs(Math.cos(step)) * 0.012 * go;
      whole.position.copy(other.applyQuaternion(whole.quaternion)).add(camera.getWorldPosition(at));
      holds(whole, near.hips, held.near);
      shines(held.near.matrix);
    },
    /** Where the thick end is now, for what flies off it. */
    tip: (into: THREE.Vector3): THREE.Vector3 =>
      into.set(0, 0.72, 0).applyMatrix4((held.near.visible ? held.near : held.far).matrix),
    stow: (): void => {
      for (const o of [far.figure.whole, near.figure.whole, held.far, held.near]) scene.remove(o);
      shape.dispose();
      look.dispose();
    },
  };
};
