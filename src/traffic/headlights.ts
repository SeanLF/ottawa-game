import * as THREE from "three";
import { headbeams } from "../draw/blocks/headbeam.ts";
import rules from "./headlights.json" with { type: "json" };

export interface Lamped {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  lamp?: string;
  shine?: number;
}
interface Lamp {
  share: number;
  high: number;
}
const table: Record<string, Lamp | undefined> = rules.lamps;
const FAULTS = ["", "left head", "right head", "left tail", "right tail", "heads", "tails", "dark"];
export const lampFault = (fleet: string, own: number): number => {
  const odds = Object.entries((rules.faults as Record<string, Record<string, number> | undefined>)[fleet] ?? {}),
    luck = (own * 0.6180339887) % 1;
  let sum = 0;
  return FAULTS.indexOf(odds.find(([, share]) => luck < (sum += share))?.[0] ?? "");
};
const LEFT: Record<number, number> = { 1: 0.5, 2: 0.5, 5: 0, 7: 0 };
export const shineOf = (fault: number): number => LEFT[fault] ?? 1;
export const lampOf = (ride: string, engine: boolean): string | null => (table[ride] ? ride : engine ? "cars" : null);
export const nearest = <T extends Lamped>(
  all: readonly T[],
  x: number,
  y: number,
  most = rules.most,
  far = rules.far,
): T[] =>
  all
    .map((car) => ({ car, away: Math.hypot(car.x - x, car.y - y) }))
    .filter(({ car, away }) => away < far && car.shine !== 0)
    .sort((a, b) => a.away - b.away)
    .slice(0, most)
    .map(({ car }) => car);
export const headlights = (scene: THREE.Object3D) => {
  const own = headbeams(scene, 1),
    left = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    ahead = new THREE.Vector3(),
    place = new THREE.Matrix4(),
    spots = Array.from({ length: rules.most }, () => {
      const spot = new THREE.SpotLight(0xffe9cc, 0, rules.reach, rules.angle, rules.soft, 1);
      spot.visible = false;
      scene.add(spot, spot.target);
      return spot;
    });
  return {
    spots,
    step: (night: number, eye: { x: number; y: number }, his: Lamped | null, others: readonly Lamped[]): void => {
      const lit = night > 0.05,
        near = lit ? [...(his ? [his] : []), ...nearest(others, eye.x, eye.y)] : [];
      spots.forEach((spot, k) => {
        const car = near[k];
        spot.visible = car !== undefined;
        if (!car) return;
        const { share, high } = table[car.lamp ?? "cars"] ?? rules.lamps.cars;
        spot.intensity = rules.power * share * (car.shine ?? 1) * night;
        spot.position.set(car.x + car.dx * (car.front + 0.1), car.z + high, -(car.y + car.dy * (car.front + 0.1)));
        spot.target.position.set(spot.position.x + car.dx, spot.position.y - rules.falls, spot.position.z - car.dy);
      });
      own.visible = lit && his !== null && (his.lamp ?? "cars") === "cars";
      own.count = own.visible ? 1 : 0;
      if (!own.visible || !his) return;
      const off = his.front + rules.long / 2 - 0.1;
      left.set(-his.dy, 0, -his.dx).multiplyScalar(rules.wide);
      ahead.set(his.dx, 0, -his.dy).multiplyScalar(rules.long);
      own.setMatrixAt(
        0,
        place.makeBasis(left, up, ahead).setPosition(his.x + his.dx * off, his.z + 0.12, -(his.y + his.dy * off)),
      );
      own.instanceMatrix.needsUpdate = true;
    },
  };
};
