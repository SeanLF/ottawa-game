import { lensOf } from "../contracts/vehicles.ts";
import * as THREE from "three";
import { z } from "zod";
import { headbeams } from "../draw/blocks/headbeam.ts";
import raw from "./headlights.json" with { type: "json" };

export interface Lamped {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  lamp?: string;
  model?: string;
  lensShift?: number;
  shine?: number;
  above?: number;
}
const tint = z.string().regex(/^#[0-9a-f]{6}$/),
  lamp = z.strictObject({
    share: z.number().min(0),
    high: z.number(),
    colour: tint.optional(),
    aim: z.enum(["ahead", "down"]).optional(),
    angle: z.number().positive().optional(),
    reach: z.number().positive().optional(),
  }),
  rules = z
    .strictObject({
      most: z.number().int().positive(),
      far: z.number().positive(),
      reach: z.number().positive(),
      angle: z.number().positive(),
      soft: z.number().min(0),
      power: z.number().min(0),
      falls: z.number().positive(),
      wide: z.number().positive(),
      long: z.number().positive(),
      height: z.number().positive(),
      colour: tint,
      models: z.record(z.string(), z.string().nullable()),
      lamps: z.record(z.string(), lamp),
      faults: z.record(z.string(), z.record(z.string(), z.number().min(0))),
    })
    .parse(raw);
type Lamp = z.infer<typeof lamp>;
const table: Record<string, Lamp | undefined> = rules.lamps;
const FAULTS = ["", "left head", "right head", "left tail", "right tail", "heads", "tails", "dark"];
export const lampFault = (fleet: string, own: number): number => {
  const odds = Object.entries(rules.faults[fleet] ?? {}),
    luck = (own * 0.6180339887) % 1;
  let sum = 0;
  return FAULTS.indexOf(odds.find(([, share]) => luck < (sum += share))?.[0] ?? "");
};
const LEFT: Record<number, number> = { 1: 0.5, 2: 0.5, 5: 0, 7: 0 };
export const shineOf = (fault: number): number => LEFT[fault] ?? 1;
export const lampOf = (ride: string, engine: boolean): string | null => (table[ride] ? ride : engine ? "cars" : null);
export const lampOfModel = (model: string): string | null => {
  const own = rules.models[model];
  return own === undefined ? (model.startsWith("bike") ? "bike" : "cars") : own;
};
const lampRow = (name?: string): Lamp => table[name ?? "cars"] ?? rules.lamps.cars;
export const lampPower = (car: Lamped, night: number): number =>
  rules.power * lampRow(car.lamp).share * (car.shine ?? 1) * night;
export const lampColour = (car: Lamped): string => lampRow(car.lamp).colour ?? rules.colour;
export const lampDown = (car: Lamped): boolean => lampRow(car.lamp).aim === "down";
const lowEnough = (car: Lamped): boolean => Math.max(0, car.above ?? car.z) <= rules.height;
export const nearest = <T extends Lamped>(
  all: readonly T[],
  x: number,
  y: number,
  most = rules.most,
  far = rules.far,
): T[] =>
  all
    .map((car) => ({ car, away: Math.hypot(car.x - x, car.y - y) }))
    .filter(({ car, away }) => away < far && car.shine !== 0 && lowEnough(car))
    .sort((a, b) => a.away - b.away)
    .slice(0, most)
    .map(({ car }) => car);
const placeLamp = (spot: THREE.SpotLight, car: Lamped, row: Lamp): void => {
  if (row.aim === "down") {
    spot.position.set(car.x, car.z + row.high, -car.y);
    spot.target.position.set(car.x, spot.position.y - rules.reach, -car.y);
    return;
  }
  const pane = car.model && lensOf(car.model)?.head,
    ahead = pane ? pane[2] + (car.lensShift ?? 0) : car.front + 0.1;
  spot.position.set(car.x + car.dx * ahead, car.z + (pane ? pane[1] : row.high), -(car.y + car.dy * ahead));
  spot.target.position.set(spot.position.x + car.dx, spot.position.y - rules.falls, spot.position.z - car.dy);
};
export const headlights = (scene: THREE.Object3D) => {
  const own = headbeams(scene, 1),
    left = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    ahead = new THREE.Vector3(),
    place = new THREE.Matrix4(),
    spots = Array.from({ length: rules.most }, () => {
      const spot = new THREE.SpotLight(rules.colour, 0, rules.reach, rules.angle, rules.soft, 1);
      spot.visible = false;
      scene.add(spot, spot.target);
      return spot;
    });
  return {
    spots,
    step: (night: number, eye: { x: number; y: number }, his: Lamped | null, others: readonly Lamped[]): void => {
      const lit = night > 0.05,
        mine = his && lowEnough(his) ? his : null,
        near = lit ? [...(mine ? [mine] : []), ...nearest(others, eye.x, eye.y)] : [];
      spots.forEach((spot, k) => {
        const car = near[k];
        spot.visible = car !== undefined;
        if (!car) return;
        const row = lampRow(car.lamp);
        spot.intensity = lampPower(car, night);
        spot.color.set(lampColour(car));
        spot.angle = row.angle ?? rules.angle;
        spot.distance = row.reach ?? rules.reach;
        placeLamp(spot, car, row);
      });
      own.visible = lit && mine !== null && mine.shine !== 0 && (mine.lamp ?? "cars") === "cars";
      own.count = own.visible ? 1 : 0;
      if (!own.visible || !mine) return;
      const off = mine.front + rules.long / 2 - 0.1;
      left.set(-mine.dy, 0, -mine.dx).multiplyScalar(rules.wide);
      ahead.set(mine.dx, 0, -mine.dy).multiplyScalar(rules.long);
      own.setMatrixAt(
        0,
        place.makeBasis(left, up, ahead).setPosition(mine.x + mine.dx * off, mine.z + 0.12, -(mine.y + mine.dy * off)),
      );
      own.instanceMatrix.needsUpdate = true;
    },
  };
};
