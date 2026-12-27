import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { toned } from "../../melee/shapes.ts";
import type { Triple } from "./gun.ts";

/** What flies off where seeds land: the tone, and chips and dust in pieces. */
export const PETALS = { tone: [0.9, 0.62, 0.3] as const, chips: 5, dust: 3 };
const MOST = 280,
  STANDS = 60,
  GROWS = 1.3,
  FADES = 2.5,
  WIDE = 0.16,
  FLAT = 0.6,
  TALL = 0.27,
  STEM = 0x4f7a35,
  HEART = 0xe0b53a,
  TONES = [0xf5f1e6, 0xf2c14b, 0xdd5b7f, 0x8a6fd0, 0xe8793a, 0x6f9ad9];
const leaf = (way: number, y: number): THREE.BufferGeometry =>
  toned(
    new THREE.PlaneGeometry(0.016, 0.075, 1, 2).translate(0, 0.0375, 0).rotateX(0.85).rotateY(way).translate(0, y, 0),
    STEM,
  );
const stalk = (): THREE.BufferGeometry =>
  mergeGeometries([
    toned(new THREE.CylinderGeometry(0.0022, 0.0034, TALL, 4, 1, true).translate(0, TALL / 2, 0), STEM),
    leaf(0.4, 0.04),
    leaf(2.6, 0.07),
    leaf(4.6, 0.11),
  ]);
const heart = (): THREE.BufferGeometry =>
  toned(new THREE.SphereGeometry(0.0105, 7, 4).scale(1, 0.6, 1).translate(0, TALL + 0.004, 0), HEART);
const petals = (): THREE.BufferGeometry =>
  mergeGeometries(
    Array.from({ length: 7 }, (_, k) =>
      toned(
        new THREE.CircleGeometry(0.5, 7)
          .scale(0.021, 0.036, 1)
          .translate(0, 0.024, 0)
          .rotateX(1.25)
          .rotateY((k / 7) * Math.PI * 2)
          .translate(0, TALL, 0),
        0xffffff,
      ),
    ),
  );
/** From nothing to its full height, there for a minute, and gone again: its share of its size so many seconds after it was sown. */
const tallAt = (age: number): number => {
  const up = Math.max(0, Math.min(1, age / GROWS)),
    down = Math.max(0, Math.min(1, (STANDS + FADES - age) / FADES));
  return (1 - (1 - up) ** 3) * down;
};
/** Flowers that stand where seeds came down. The oldest goes when there are too many. Places are east, north, up. */
export const blooms = (scene: THREE.Scene) => {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    green = new THREE.InstancedMesh(mergeGeometries([stalk(), heart()]), paint, MOST),
    heads = new THREE.InstancedMesh(petals(), paint, MOST),
    all = [green, heads],
    m = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    tip = new THREE.Euler(),
    at = new THREE.Vector3(),
    size = new THREE.Vector3(),
    tone = new THREE.Color();
  const sown: {
    x: number;
    y: number;
    z: number;
    since: number;
    wide: number;
    lean: number;
    way: number;
    done: boolean;
  }[] = [];
  let next = 0;
  for (const mesh of all) {
    Object.assign(mesh, { count: 0, frustumCulled: false, receiveShadow: true });
    scene.add(mesh);
  }
  const sow = (x: number, y: number, z: number, t: number): void => {
    const k = next;
    next = (next + 1) % MOST;
    sown[k] = {
      x,
      y,
      z,
      since: t + Math.random() * 0.4,
      wide: 0.7 + Math.random() * 0.7,
      lean: Math.random() * 0.3,
      way: Math.random() * 6.28,
      done: false,
    };
    heads.setColorAt(k, tone.set(TONES[Math.floor(Math.random() * TONES.length)]));
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  };
  return {
    all,
    /** One seed came down here; on a wall nothing grows. */
    lands: ([x, y, z]: Triple, [, , up]: Triple, t: number): void => {
      if (up < FLAT) return;
      for (let k = 0; k < 2; k += 1)
        sow(x + (Math.random() - 0.5) * 2 * WIDE, y + (Math.random() - 0.5) * 2 * WIDE, z, t);
    },
    /** Around the feet of somebody who got a load of it. */
    rings: ({ x, y, z }: { x: number; y: number; z: number }, t: number): void => {
      for (let k = 0; k < 7; k += 1) {
        const a = ((k + Math.random()) / 7) * Math.PI * 2,
          r = 0.45 + Math.random() * 0.35;
        sow(x + Math.cos(a) * r, y + Math.sin(a) * r, z, t);
      }
    },
    step: (t: number): void => {
      let moved = false;
      sown.forEach((s, k) => {
        const age = t - s.since;
        if (s.done && (age < STANDS || age > STANDS + FADES + 1)) return;
        s.done = age > GROWS && (age < STANDS || age > STANDS + FADES);
        m.compose(
          at.set(s.x, s.z, -s.y),
          turn.setFromEuler(tip.set(Math.sin(s.way) * s.lean, s.way, Math.cos(s.way) * s.lean)),
          size.setScalar(s.wide * tallAt(age)),
        );
        for (const mesh of all) mesh.setMatrixAt(k, m);
        moved = true;
      });
      for (const mesh of all) {
        mesh.count = sown.length;
        mesh.visible = sown.length > 0;
        if (moved) mesh.instanceMatrix.needsUpdate = true;
      }
    },
    stow: (): void => {
      for (const mesh of all) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
      }
      paint.dispose();
    },
  };
};
