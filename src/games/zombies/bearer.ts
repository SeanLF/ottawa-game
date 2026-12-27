import * as THREE from "three";
import { me, uni } from "../../core/core";
import { figure, MINE } from "../../player/figure";
import { frame } from "../../you/fit.ts";
import { refit, shiftOf } from "../../you/fitted.ts";
import { type Look, lookOf } from "../../you/look.ts";
import { chosen, chosenKey } from "../../you/who";
import { MOVES } from "../../player/gait.ts";
import type { Hold, Rides } from "../../player/hold";
import { about } from "../../rides/board";
import { type Act, carriage, type Now, REACHES, type Sheet, type Walk } from "./carriage.ts";
import { sleeves } from "./sleeves.ts";
import type { Piece } from "./guns.ts";
import { WRIST } from "./sleeves.ts";
import { eased, fired, footing, holstered, next, pulled, ready, type Wish } from "./stance.ts";

/** Whoever has the gun in his hands: his body seen from outside, and his arms for his own eyes. */
export interface Bearer {
  figure: Hold["figure"];
  floor: { value: number };
  feet: Hold["feet"];
  turns: Hold["turns"];
  aims: () => boolean;
  /** The bare arms, and everything else that is in the scene. */
  arms: THREE.Mesh;
  all: THREE.Object3D[];
  step: (dt: number, wish: Wish) => void;
  /** 1 while the gun is out, down to 0 when it is put away. */
  out: () => number;
  /** Raised far enough to shoot; for his own eyes it always is once it is out. */
  ready: (eyes: boolean) => boolean;
  /** How far back, and up, the left hand has drawn the wood of a pump or the pouch of a slingshot, in metres. */
  pumps: (far: number, up?: number) => void;
  pulls: () => void;
  fires: (much: number) => void;
  /** How far his hands are at the loading of it. */
  loading: () => number;
  /** Where the gun is in the space of his figure. False while it is not to be seen. */
  gun: (into: THREE.Matrix4) => boolean;
  /** On a ride: his right arm leaves it for the gun. */
  rides: Rides;
  /** Puts his arms where the gun has its place before his eyes, and says where the gun is then. With `one` hand, or a gun for a single one, the left stays away until he loads. */
  eyes: (place: THREE.Matrix4, gun: THREE.Matrix4, aim: number, one: boolean, single?: Piece["single"]) => void;
  stow: () => void;
}
const get = async (file: string): Promise<Response> => {
  const r = await fetch(`/models/folk/${file}`);
  if (!r.ok) throw new Error(`${file} ${r.status}`);
  return r;
};
/** All men share a mesh for their bare arms, for their sheets are laid out alike; each woman has her own. */
const armsOf = ({ arms, hers }: Look, holds: string): string => (hers ? `arms-6-${holds}-${arms}` : `arms-5-${holds}`),
  HAND = frame.bones.indexOf("hand_r");
const ONLY: Act = [0, 1, 0, 0],
  BONES = 25,
  FISTS = [0.8, 1] as const,
  /** How far the first finger lies beside the middle one, in metres. */ ASIDE = 0.021,
  /** The man with the rifle was recorded with a light one. */ HARD: Record<string, number> = { long: 1.8 },
  /** How far under the picture the left hand waits, in metres. */ UNDER = 0.6;
/** His body moves as recorded men did, see moves.mjs. */
export const recorded = async (
  scene: THREE.Scene,
  holds: string,
  load: (file: string) => Promise<THREE.BufferGeometry>,
  /** He holds nothing: his own finger is the barrel. */ points = false,
): Promise<Bearer> => {
  const first = await lookOf(chosen()),
    file = `me-guns-4-${holds}`,
    own = await get(`${file}.json`).then((r) => r.json() as Promise<Sheet>),
    limb = async (look: Look): Promise<THREE.BufferGeometry> => {
      const g = await load(armsOf(look, points ? "finger" : holds));
      if (look.narrow !== 1) {
        const uv = g.getAttribute("uv");
        for (let k = 0; k < uv.count; k += 1) uv.setX(k, uv.getX(k) * look.narrow);
      }
      return g;
    },
    half = (name: string): Promise<Uint16Array> =>
      get(name)
        .then((r) => r.arrayBuffer())
        .then((b) => new Uint16Array(b)),
    [moves, walks, shape, { acts }] = await Promise.all([
      half(`${file}.bones`),
      half(`${MOVES}.bones`),
      limb(first),
      about(),
    ]),
    skin = new THREE.MeshStandardMaterial({ map: first.map, roughness: 0.8 });
  const cells = new Uint16Array(BONES * 12),
    floor = { value: 0 },
    body = await figure(MINE.body, BONES, 1, floor, cells),
    his = carriage(own, moves, walks),
    stood = (acts as Record<"stand", Act>).stand,
    limbs = own.bones.flatMap((n, k) => (/^(clavicle|upperarm|lowerarm|hand)_/.test(n) ? [k] : [])),
    bones = limbs.map(() => new THREE.Bone());
  body.whole.visible = false;
  scene.add(body.whole);
  const arms = new THREE.SkinnedMesh(shape, skin),
    idle: Walk = { a: stood, x: 0, b: stood, y: 0, k: 0 },
    back = new THREE.Matrix4(),
    gun = new THREE.Matrix4(),
    look = new THREE.Vector3(),
    way = new THREE.Matrix4(),
    wrist = limbs.findIndex((k) => own.bones[k] === "hand_r"),
    grip = own.bones.indexOf("hand_r"),
    sleeve = limbs.flatMap((k, i) => (/^(clavicle|upperarm|lowerarm)_r$/.test(own.bones[k]) ? [i] : [])),
    bent = new THREE.Euler(),
    at = new THREE.Matrix4(),
    palms = own.hands.map((p) => new THREE.Vector3(...(p as [number, number, number])));
  let hers = first.hers,
    asked = chosenKey();
  const plain = new Float32Array(BONES * 12),
    fitted = new Float32Array(BONES * 12),
    part = new THREE.Matrix4();
  /** He is somebody else now: other arms, in another skin. */
  const changes = (): void => {
    const next = chosenKey();
    if (next === asked) return;
    asked = next;
    lookOf(chosen())
      .then(async (look) => {
        const shape = await limb(look);
        if (next !== asked) return;
        hers = look.hers;
        arms.geometry.dispose();
        arms.geometry = shape;
        skin.map = look.skin;
      })
      .catch((e: unknown) => {
        console.warn("no arms for him", String(e));
      });
  };
  const limbsNow = (): void => {
    if (!hers) {
      limbs.forEach((k, i) => {
        his.cell(k, bones[i].matrixWorld);
      });
      return;
    }
    for (let k = 0; k < BONES; k += 1) {
      const e = his.cell(k, part).elements;
      for (let row = 0; row < 3; row += 1) for (let c = 0; c < 4; c += 1) plain[k * 12 + row * 4 + c] = e[c * 4 + row];
    }
    refit(plain, fitted, true);
    limbs.forEach((k, i) => {
      const o = k * 12,
        f = fitted;
      bones[i].matrixWorld.set(
        f[o],
        f[o + 1],
        f[o + 2],
        f[o + 3],
        f[o + 4],
        f[o + 5],
        f[o + 6],
        f[o + 7],
        f[o + 8],
        f[o + 9],
        f[o + 10],
        f[o + 11],
        0,
        0,
        0,
        1,
      );
    });
  };
  arms.bindMode = THREE.DetachedBindMode;
  arms.bind(
    new THREE.Skeleton(
      bones,
      limbs.map(() => new THREE.Matrix4()),
    ),
    new THREE.Matrix4(),
  );
  arms.matrixAutoUpdate = false;
  const cloth = sleeves(arms);
  cloth.step(uni.uNight.value);
  body.feel.uHands.value = palms;
  if (points) {
    body.feel.uPoint.value = ASIDE;
    body.feel.uUp.value.set(0, 1);
  }
  let s = holstered(),
    aside = 0,
    tilt = 0,
    loads = 0,
    pump = 0,
    lift = 0,
    behind = false;
  const now = (more: Partial<Now>): Now => ({
    out: s.out,
    aim: s.aim,
    load: s.load,
    stand: s.stand,
    loads,
    shots: s.shots,
    t: uni.uT.value,
    aside,
    tilt,
    pump,
    lift,
    sways: 1,
    walk: idle,
    ...more,
  });
  his.pose(now({ out: 1, aim: 1, load: 0, stand: 1, shots: [], aside: 0, tilt: 0, sways: 0 }));
  back.copy(his.gun(gun)).invert();
  return {
    floor,
    arms,
    all: [arms, body.whole],
    aims: () => s.raised,
    out: () => s.out,
    ready: (eyes) => (eyes ? s.out > 0.85 : ready(s)),
    loading: () => s.load,
    figure: {
      ...body,
      play: (a, x, b = a, y = x, k = 0, jump = null) => {
        his.pose(now({ walk: { a, x, b, y, k, jump } }));
        his.cells(cells);
        body.feel.uFists.value.set(FISTS[0], FISTS[1]).multiplyScalar(eased(s.out / REACHES));
        body.fresh();
        body.play(ONLY, 0);
      },
    },
    feet: (p) => {
      const to = footing(p, s.raised, behind);
      behind = to.back;
      return to;
    },
    turns: (a, up) => {
      aside = a;
      tilt = up;
    },
    step: (dt, wish) => {
      changes();
      if (wish.loads > 0) loads = wish.loads;
      s = next(s, wish, uni.uT.value, dt);
    },
    pulls: () => {
      s = pulled(s, uni.uT.value);
    },
    pumps: (far, up = 0) => {
      pump = far;
      lift = up;
    },
    fires: (much) => {
      s = fired(s, much * (HARD[holds] ?? 1), uni.uT.value);
    },
    gun: (into) => {
      his.gun(into);
      /** The rows are those of a grown man: on a smaller body it goes to that body's own hand, and is as much smaller. */
      if (body.scaled() !== 1) into.premultiply(his.cell(grip, part).invert()).premultiply(body.joint(grip, way));
      return s.out > REACHES;
    },
    rides: (whole, bent, feel) => {
      if (s.out <= 0) return false;
      whole.updateWorldMatrix(true, false);
      look
        .set(Math.cos(me.look) * Math.cos(me.tilt), Math.sin(me.tilt), -Math.sin(me.look) * Math.cos(me.tilt))
        .transformDirection(way.copy(whole.matrixWorld).invert());
      his.astride(bent, look, { ...s, loads, t: uni.uT.value });
      feel.uHands.value = palms;
      feel.uFists.value.set(Math.max(feel.uFists.value.x, FISTS[0] * eased(s.load)), eased(s.out / REACHES));
      return true;
    },
    eyes: (place, into, aim, one, single) => {
      const busy = eased(s.load),
        had = single ? 1 - busy : 0;
      his.pose(
        now({
          aim: 1,
          stand: 1,
          aside: 0,
          tilt: 0,
          sways: 1 - 0.9 * aim,
          shots: s.shots.map((q) => ({ at: q.at, much: q.much * 0.5 })),
        }),
      );
      if (single) place.multiply(way.makeTranslation(0, 0, single.out * aim * had));
      arms.matrix.multiplyMatrices(place, back);
      limbsNow();
      limbs.forEach((k, i) => {
        if ((one || single) && own.bones[k].endsWith("_l")) bones[i].matrixWorld.elements[13] -= UNDER * (1 - busy);
      });
      into.multiplyMatrices(arms.matrix, his.gun(gun));
      if (single && had > 0) {
        const [x, y, z] = single.hand;
        arms.matrix
          .copy(into)
          .multiply(way.makeRotationFromEuler(bent.set(x * had, y * had, z * had)))
          .multiply(at.copy(gun).invert()); // round the grip where it is now, so that a kick moves both
        look.set(-WRIST[0], WRIST[1], WRIST[2]);
        if (hers) look.applyMatrix4(shiftOf(HAND));
        look.applyMatrix4(bones[wrist].matrixWorld);
        way
          .makeRotationFromEuler(bent.set(single.bend * had, -single.turn * had, 0, "YXZ"))
          .setPosition(look)
          .multiply(at.makeTranslation(-look.x, -look.y, -look.z));
        bent.order = "XYZ";
        for (const i of sleeve) bones[i].matrixWorld.premultiply(way);
      }
      cloth.step(uni.uNight.value);
    },
    stow: () => {
      for (const o of [arms, body.whole]) scene.remove(o);
      cloth.stow();
      arms.skeleton.dispose();
      arms.geometry.dispose();
      skin.dispose();
    },
  };
};
