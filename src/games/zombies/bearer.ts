import * as THREE from "three";
import { uni } from "../../core";
import { sheet as skinOf } from "../../people/closet";
import { figure, MINE } from "../../player/figure";
import type { Hold } from "../../player/hold";
import { about } from "../../rides/board";
import { type Act, carriage, type Name, type Now, REACHES, type Sheet, type Walk } from "./carriage.ts";
import { eased, fired, footing, holstered, next, pulled, ready, type Wish } from "./stance.ts";

/** Whoever has the gun in his hands: his body seen from outside, and his arms for his own eyes. */
export interface Bearer {
  figure: Hold["figure"]; floor: { value: number }; feet?: Hold["feet"]; turns?: Hold["turns"]; aims: () => boolean;
  /** The bare arms, and everything else that is in the scene. */
  arms: THREE.Mesh; all: THREE.Object3D[];
  step: (dt: number, wish: Wish) => void;
  /** 1 while the gun is out, down to 0 when it is put away. */
  out: () => number;
  /** Raised far enough to shoot; for his own eyes it always is once it is out. */
  ready: (eyes: boolean) => boolean;
  pulls: () => void; fires: (much: number) => void;
  /** How far the loading is that his arms show themselves; a stiff one shows none. */
  loading: () => number;
  /** Where the gun is in the space of his figure. False while it is not to be seen. */
  gun: (into: THREE.Matrix4, row: number, thrown: number) => boolean;
  /** Puts his arms where the gun has its place before his eyes, and says where the gun is then. */
  eyes: (place: THREE.Matrix4, gun: THREE.Matrix4, aim: number) => void;
  stow: () => void;
}
const get = async (file: string): Promise<Response> => { const r = await fetch(`/models/folk/${file}`); if (!r.ok) throw new Error(`${file} ${r.status}`); return r; };
const bare = async (): Promise<THREE.MeshStandardMaterial> => new THREE.MeshStandardMaterial({ map: await skinOf(MINE.person), roughness: 0.8 });
const ONLY: Act = [0, 1, 0, 0], BONES = 25, FISTS = [0.8, 1] as const;
/** His body moves as recorded men did, see moves.mjs. */
export const recorded = async (scene: THREE.Scene, holds: string, load: (file: string) => Promise<THREE.BufferGeometry>): Promise<Bearer> => {
  const file = `me-guns-1-${holds}`, half = (name: string): Promise<Uint16Array> => get(name).then((r) => r.arrayBuffer()).then((b) => new Uint16Array(b)), [own, moves, walks, shape, skin, { acts }] = await Promise.all([get(`${file}.json`).then((r) => r.json() as Promise<Sheet>), half(`${file}.bones`), half("me.bones"), load(`arms-4-${holds}`), bare(), about()]);
  const cells = new Uint16Array(BONES * 12), floor = { value: 0 }, body = await figure(MINE.body, BONES, 1, floor, cells), his = carriage(own, moves, walks), stood = (acts as Record<"stand", Act>).stand, limbs = own.bones.flatMap((n, k) => (/^(clavicle|upperarm|lowerarm|hand)_/.test(n) ? [k] : [])), bones = limbs.map(() => new THREE.Bone());
  body.feel.uHands.value = own.hands.map((p) => new THREE.Vector3(...(p as [number, number, number])));
  body.whole.visible = false;
  scene.add(body.whole);
  const arms = new THREE.SkinnedMesh(shape, skin), idle: Walk = { a: stood, x: 0, b: stood, y: 0, k: 0 }, back = new THREE.Matrix4(), gun = new THREE.Matrix4();
  arms.bindMode = THREE.DetachedBindMode;
  arms.bind(new THREE.Skeleton(bones, limbs.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  arms.matrixAutoUpdate = false;
  let s = holstered(), aside = 0, tilt = 0, loads = 0, behind = false;
  const now = (more: Partial<Now>): Now => ({ out: s.out, aim: s.aim, load: s.load, stand: s.stand, loads, shots: s.shots, t: uni.uT.value, aside, tilt, sways: 1, walk: idle, ...more });
  his.pose(now({ out: 1, aim: 1, load: 0, stand: 1, shots: [], aside: 0, tilt: 0, sways: 0 }));
  back.copy(his.gun(gun)).invert();
  return {
    floor, arms, all: [arms, body.whole], aims: () => s.raised, out: () => s.out, ready: (eyes) => (eyes ? s.out > 0.85 : ready(s)), loading: () => s.load,
    figure: { ...body, play: (a, x, b = a, y = x, k = 0) => {
      his.pose(now({ walk: { a, x, b, y, k } }));
      his.cells(cells);
      body.feel.uFists.value.set(FISTS[0], FISTS[1]).multiplyScalar(eased(s.out / REACHES));
      body.fresh();
      body.play(ONLY, 0);
    } },
    feet: (p) => { const to = footing(p, s.raised, behind); behind = to.back; return to; },
    turns: (a, up) => { aside = a; tilt = up; },
    step: (dt, wish) => { if (wish.loads > 0) loads = wish.loads; s = next(s, wish, uni.uT.value, dt); },
    pulls: () => { s = pulled(s, uni.uT.value); }, fires: (much) => { s = fired(s, much, uni.uT.value); },
    gun: (into) => { his.gun(into); return s.out > REACHES; },
    eyes: (place, into, aim) => {
      his.pose(now({ aim: 1, stand: 1, aside: 0, tilt: 0, sways: 1 - 0.9 * aim, shots: s.shots.map((q) => ({ at: q.at, much: q.much * 0.5 })) }));
      arms.matrix.multiplyMatrices(place, back);
      limbs.forEach((k, i) => his.cell(k, bones[i].matrixWorld));
      into.multiplyMatrices(arms.matrix, his.gun(gun));
    },
    stow: () => { for (const o of [arms, body.whole]) scene.remove(o); arms.skeleton.dispose(); shape.dispose(); skin.dispose(); },
  };
};
/** The older way, for long guns until their motion is recorded too: one pose of the arms on his walk, and one of the moment of a shot. */
export const stiff = async (scene: THREE.Scene, holds: string, load: (file: string) => Promise<THREE.BufferGeometry>): Promise<Bearer> => {
  const file = `armed-3-${holds}`, floor = { value: 0 }, [{ bones, id }, known] = await Promise.all([about(), get(`${file}.json`).then((r) => r.json() as Promise<{ frames: number; mounts: number[] }>)]), [shape, skin, body] = await Promise.all([load(`arms-3-${holds}`), bare(), figure(id, bones, known.frames, floor, file)]), arms = new THREE.Mesh(shape, skin), half = known.frames / 2;
  let out = 0, thrown = 0;
  body.whole.visible = false;
  scene.add(body.whole);
  arms.matrixAutoUpdate = false;
  return {
    floor, arms, all: [arms, body.whole], aims: () => true, out: () => out, ready: () => true, loading: () => 0, pulls: () => {}, fires: () => {},
    figure: { ...body, play: (a, at, b = a, bt = at, k = 0) => { if (k > 0.02 || !thrown) body.play(a, at, b, bt, k); else body.play(a, at, [a[0] + half, a[1], a[2], a[3]], at, thrown); } },
    step: (_, { on }) => { out = on ? 1 : 0; },
    gun: (into, at, much) => { thrown = much; const o = Math.max(0, Math.min(half - 1, Math.floor(at))) * 12, m = known.mounts, e = (k: number): number => m[o + k] * (1 - thrown) + m[o + half * 12 + k] * thrown; into.set(e(0), e(1), e(2), e(3), e(4), e(5), e(6), e(7), e(8), e(9), e(10), e(11), 0, 0, 0, 1); return true; },
    eyes: (place, into) => { arms.matrix.copy(place); into.copy(place); },
    stow: () => { for (const o of [arms, body.whole]) scene.remove(o); shape.dispose(); skin.dispose(); },
  };
};
export type { Name };
