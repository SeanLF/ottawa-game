import * as THREE from "three";
import { setKelvin } from "three/addons/utils/ColorUtils.js";
import { z } from "zod";
import { lensOf } from "../../base/contracts/vehicles.ts";
import { headbeams } from "../../base/drawing/shader-nodes/headlight-beams.ts";
import raw from "./headlights.json" with { type: "json" };

export interface Lamped {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear?: number;
  wide?: number;
  lamp?: string;
  model?: string;
  lensShift?: number;
  section?: string;
  shine?: number;
  fault?: number;
  brake?: boolean | number;
  braking?: boolean;
  above?: number;
  beacons?: [number, number, number][];
  own?: number;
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
      lights: z.number().int().positive(),
      reach: z.number().positive(),
      angle: z.number().positive(),
      soft: z.number().min(0),
      power: z.number().min(0),
      falls: z.number().positive(),
      splay: z.number().nonnegative(),
      wide: z.number().positive(),
      long: z.number().positive(),
      height: z.number().positive(),
      colour: tint,
      kelvins: z.record(z.string(), z.number().int().positive()),
      tints: z.record(z.string(), z.record(z.string(), z.number().min(0))),
      warm: z.array(z.string()),
      models: z.record(z.string(), z.string().nullable()),
      lamps: z.record(z.string(), lamp),
      faults: z.record(z.string(), z.record(z.string(), z.number().min(0))),
      tail: z.strictObject({
        reach: z.number().positive(),
        power: z.number().min(0),
        brake: z.number().positive(),
        colour: tint,
      }),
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
export const lampTaken = (model: string | undefined, lamp: string | null): string | null =>
  model !== undefined && Object.hasOwn(rules.models, model) ? rules.models[model] : lamp;
const lampRow = (name?: string): Lamp => table[name ?? "cars"] ?? rules.lamps.cars;
export const lampPower = (car: Lamped, night: number): number =>
  rules.power * lampRow(car.lamp).share * (car.shine ?? 1) * night;
type LitCar = Pick<Lamped, "lamp" | "model" | "own">;
const seedOf = (car: LitCar): number => {
  if (car.own !== undefined) return (((car.own * 0.6180339887) % 1) + 1) % 1;
  let sum = 0;
  for (const ch of `${car.model ?? ""}:${car.lamp ?? ""}`) sum = (sum * 31 + ch.charCodeAt(0)) % 1000003;
  return (sum * 0.6180339887) % 1;
};
export const lampKelvin = (car: LitCar): number => {
  const group = car.model && rules.warm.includes(car.model) ? "work" : "cars",
    shares = rules.tints[group] ?? rules.tints.cars,
    total = Object.values(shares).reduce((sum, share) => sum + share, 0),
    luck = seedOf(car) * total;
  let sum = 0;
  for (const [name, share] of Object.entries(shares)) if (luck < (sum += share)) return rules.kelvins[name] ?? 3200;
  return rules.kelvins[Object.keys(shares)[0] ?? "halogen"] ?? 3200;
};
export const lampColour = (car: LitCar): string => {
  const own = lampRow(car.lamp).colour;
  return own ?? `#${setKelvin(new THREE.Color(), lampKelvin(car)).getHexString()}`;
};
export const lampDown = (car: Lamped): boolean => lampRow(car.lamp).aim === "down";
const lowEnough = (car: Lamped): boolean => Math.max(0, car.above ?? car.z) <= rules.height;
export const nearest = <T extends Lamped>(all: readonly T[], x: number, y: number, most = rules.most): T[] =>
  all
    .map((car) => ({ car, away: Math.hypot(car.x - x, car.y - y) }))
    .filter(({ car }) => car.shine !== 0 && lowEnough(car))
    .sort((a, b) => a.away - b.away)
    .slice(0, most)
    .map(({ car }) => car);
const faultOn = (fault: number | undefined, side: number, head: boolean): boolean => {
  if (fault === undefined || fault === 0) return true;
  if (fault === 7) return false;
  if (head) return fault !== 5 && !(side < 0 && fault === 1) && !(side > 0 && fault === 2);
  return fault !== 6 && !(side < 0 && fault === 3) && !(side > 0 && fault === 4);
};
const litOn = (car: Lamped, side: number, head: boolean): boolean => {
  if ((car.shine ?? 1) === 0) return false;
  return faultOn(car.fault, side, head);
};
const placeAhead = (spot: THREE.SpotLight, car: Lamped, row: Lamp, to: [number, number, number], side = 0): void => {
  if (row.aim === "down") {
    spot.position.set(car.x, car.z + row.high, -car.y);
    spot.target.position.set(car.x, spot.position.y - rules.reach, -car.y);
    spot.target.updateMatrixWorld();
    return;
  }
  spot.position.set(...to);
  const out = side * rules.splay;
  spot.target.position.set(
    spot.position.x + car.dx - car.dy * out,
    spot.position.y - rules.falls,
    spot.position.z - car.dy - car.dx * out,
  );
  spot.target.updateMatrixWorld();
};
const atSide = (car: Lamped, along: number, y: number, side: number, lateral: number): [number, number, number] => [
  car.x + car.dx * along - car.dy * side * lateral,
  car.z + y,
  -(car.y + car.dy * along) - car.dx * side * lateral,
];
interface Budget {
  spots: THREE.SpotLight[];
  tails: THREE.PointLight[];
  used: number;
  headAt: number;
  tailAt: number;
}
interface Rig extends Budget {
  own: THREE.InstancedMesh;
  left: THREE.Vector3;
  up: THREE.Vector3;
  ahead: THREE.Vector3;
  place: THREE.Matrix4;
  tint: THREE.Color;
}
const makeSpot = (scene: THREE.Object3D): THREE.SpotLight => {
  const spot = new THREE.SpotLight(rules.colour, 0, rules.reach, rules.angle, rules.soft, 1);
  spot.visible = false;
  scene.add(spot);
  return spot;
};
const makeTail = (scene: THREE.Object3D): THREE.PointLight => {
  const light = new THREE.PointLight(rules.tail.colour, 0, rules.tail.reach, 1);
  light.visible = false;
  scene.add(light);
  return light;
};
const rigOf = (scene: THREE.Object3D): Rig => {
  const count = Math.min(rules.most * 2, rules.lights);
  return {
    own: headbeams(scene, 1),
    left: new THREE.Vector3(),
    up: new THREE.Vector3(0, 1, 0),
    ahead: new THREE.Vector3(),
    place: new THREE.Matrix4(),
    tint: new THREE.Color(),
    spots: Array.from({ length: count }, () => makeSpot(scene)),
    tails: Array.from({ length: count }, () => makeTail(scene)),
    used: 0,
    headAt: 0,
    tailAt: 0,
  };
};
const nextSpot = (budget: Budget): THREE.SpotLight | undefined => {
  if (budget.used >= rules.lights || budget.headAt >= budget.spots.length) return undefined;
  budget.used += 1;
  return budget.spots[budget.headAt++];
};
const nextTail = (budget: Budget): THREE.PointLight | undefined => {
  if (budget.used >= rules.lights || budget.tailAt >= budget.tails.length) return undefined;
  budget.used += 1;
  return budget.tails[budget.tailAt++];
};
const resetLights = (rig: Budget): void => {
  for (const spot of rig.spots) spot.visible = false;
  for (const tail of rig.tails) tail.visible = false;
  rig.used = 0;
  rig.headAt = 0;
  rig.tailAt = 0;
};
const aimSpot = (spot: THREE.SpotLight, car: Lamped, row: Lamp): void => {
  spot.color.set(lampColour(car));
  spot.angle = row.angle ?? rules.angle;
  spot.distance = row.reach ?? rules.reach;
};
const placeDown = (budget: Budget, car: Lamped, row: Lamp, night: number): boolean => {
  const spot = nextSpot(budget);
  if (!spot) return false;
  placeAhead(spot, car, row, [car.x, car.z + row.high, -car.y]);
  aimSpot(spot, car, row);
  spot.intensity = lampPower(car, night);
  spot.visible = true;
  return true;
};
type Lens = NonNullable<ReturnType<typeof lensOf>>;
const placeHeads = (budget: Budget, car: Lamped, row: Lamp, night: number, head: Lens["head"]): void => {
  const half = lampPower(car, night) / 2,
    lateral = head ? head[0] : (car.wide ?? 0) * 0.35,
    along = (head ? head[2] : car.front + 0.1) + (car.lensShift ?? 0),
    high = head ? head[1] : row.high;
  for (const side of [-1, 1]) {
    const spot = nextSpot(budget);
    if (!spot) break;
    const on = litOn(car, side, true),
      intensity = on ? half : 0;
    placeAhead(spot, car, row, atSide(car, along, high, side, lateral), side);
    aimSpot(spot, car, row);
    spot.intensity = intensity;
    spot.visible = intensity > 0;
  }
};
const placeTails = (budget: Budget, car: Lamped, row: Lamp, night: number, tail: Lens["tail"]): void => {
  const tailLateral = tail ? tail[0] : (car.wide ?? 0) * 0.35,
    tailAlong = (tail ? tail[2] : (car.rear ?? -car.front) - 0.1) + (car.lensShift ?? 0),
    tailHigh = tail ? tail[1] : row.high,
    braking = Boolean(car.braking ?? car.brake),
    strength = rules.tail.power * row.share * (car.shine ?? 1) * (braking ? rules.tail.brake : 1) * night;
  for (const side of [-1, 1]) {
    const light = nextTail(budget);
    if (!light) break;
    const on = litOn(car, side, false),
      intensity = on ? strength : 0,
      [x, y, z] = atSide(car, tailAlong, tailHigh, side, tailLateral);
    light.position.set(x, y, z);
    light.intensity = intensity;
    light.visible = intensity > 0;
  }
};
export const endsOf = (section = ""): { head: boolean; tail: boolean } => ({
  head: !/-(mid|rear)$/.test(section),
  tail: !/-(mid|front)$/.test(section),
});
const updateCar = (budget: Budget, car: Lamped, night: number): boolean => {
  const row = lampRow(car.lamp),
    lens = car.model && !car.section ? lensOf(car.model) : undefined;
  if (row.aim === "down") return placeDown(budget, car, row, night);
  const ends = endsOf(car.section);
  if (ends.head) placeHeads(budget, car, row, night, lens?.head);
  if (["planes", "helicopters", "boats"].includes(car.lamp ?? "")) return true;
  if (ends.tail) placeTails(budget, car, row, night, lens?.tail);
  return true;
};
const updateBeam = (rig: Rig, mine: Lamped | null, lit: boolean): void => {
  const own = rig.own;
  own.visible = lit && mine !== null && litOn(mine, -1, true) && (mine.lamp ?? "cars") === "cars";
  own.count = own.visible ? 1 : 0;
  if (!own.visible || !mine) return;
  own.setColorAt(0, rig.tint.set(lampColour(mine)));
  if (own.instanceColor) own.instanceColor.needsUpdate = true;
  const pane = mine.model ? lensOf(mine.model)?.head : undefined,
    start = (pane ? pane[2] + (mine.lensShift ?? 0) : mine.front + 0.1) + rules.long / 2,
    high = mine.z + (pane ? pane[1] : 0.12);
  rig.left.set(-mine.dy, 0, -mine.dx).multiplyScalar(rules.wide);
  rig.ahead.set(mine.dx, 0, -mine.dy).multiplyScalar(rules.long);
  own.setMatrixAt(
    0,
    rig.place
      .makeBasis(rig.left, rig.up, rig.ahead)
      .setPosition(mine.x + mine.dx * start, high, -(mine.y + mine.dy * start)),
  );
  own.instanceMatrix.needsUpdate = true;
};
const stepRig = (
  rig: Rig,
  night: number,
  eye: { x: number; y: number },
  his: Lamped | null,
  others: () => readonly Lamped[],
): void => {
  const lit = night > 0.05,
    mine = his && lowEnough(his) ? his : null,
    cars = lit
      ? [...(mine ? [mine] : []), ...nearest(others(), eye.x, eye.y, Math.max(0, rules.most - (mine ? 1 : 0)))]
      : [];
  resetLights(rig);
  for (const car of cars) if (!updateCar(rig, car, night)) break;
  updateBeam(rig, mine, lit);
};
export const headlights = (scene: THREE.Object3D) => {
  const rig = rigOf(scene);
  return {
    spots: rig.spots,
    tails: rig.tails,
    step: (night: number, eye: { x: number; y: number }, his: Lamped | null, others: () => readonly Lamped[]): void =>
      stepRig(rig, night, eye, his, others),
  };
};
