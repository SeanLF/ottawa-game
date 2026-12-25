import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { company } from "../bodies";
import { uni } from "../core";
import { actOf, start, steer, travel } from "../people/motion";
import { type Figure, figure, MINE } from "./figure";
import { hold } from "./hold";
import { type Cyclist, riders } from "../riders";
import { nodded } from "../rides/knock.ts";
import type { Stage } from "../fly/stage.ts";
import type { Footing } from "../rides/needs.ts";
import type { Wheels } from "./move.ts";
import { garage, packed, type Vehicle } from "../wheels";

export interface Riding { x: number; y: number; z: number; face: number; lean: number; ahead: number; down: number; jolt: number; nod: number; beat: number; stop: number; on: Footing | null; bend: number; line: number; sits?: { down: number; low: number; z: number; high: number } | null; under: (x: number, y: number) => number; paint?: string; /** Up or down through the air, in m/s. */ rise?: number; /** He falls and nothing holds him. */ falls?: boolean; /** He crouches to go up, is just off, or has just landed. */ stage?: Stage | null }
export type Drawer = (dt: number, p: Riding | null) => void;
const PERSON = "Male_Adult_08", SMOOTH = 8;
export const cycle = async (scene: THREE.Scene, { model = "bike-hybrid", paint = "#2f6f73", knock }: Pick<Wheels, "model" | "paint" | "knock">, person = PERSON): Promise<Drawer> => {
  const [people, crew, bikes] = await Promise.all([company(scene), riders(scene), fetch("/models/rides/bikes.json?3").then((r) => { if (!r.ok) throw new Error(`bikes.json ${r.status}`); return r.json() as Promise<Vehicle[]>; })]), make = bikes.find((b) => b.id === model), who = people.list.findIndex((p) => p.id === person);
  if (!make || who < 0) throw new Error(`no ${make ? person : model}`);
  const yard = await garage(scene, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [make], 1, false), { cars, shade, shapeAt, shadeAt } = yard, base = make.base ?? (make.front - make.rear) * 0.6;
  const me: Cyclist = { x: 0, y: 0, kind: 0, v: 0, paint: new THREE.Color(paint), draw: 0, look: 0, move: start(0, 0), rider: { who, own: MINE.own, slot: -1, shape: 0, shell: 0 }, yard };
  const place = new THREE.Matrix4(), tilt = new THREE.Matrix4(), dive = new THREE.Matrix4(), turn = new THREE.Quaternion(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), tone = new THREE.Vector4();
  let shown = false, pull = 0, his: Figure | null = null, asked = false;
  const floor = { value: 0 }, { rows, people: seated } = people.seats, bends = rows[(make.fit ?? "upright") as keyof typeof rows], poses = Math.max(...Object.values(rows).flatMap(({ ride, stop }) => [ride[0] + ride[1], stop[0] + stop[1]]));
  /** In the crowd he cannot hold a gun, so with one he is drawn by himself, on the same poses. */
  const alone = (): void => { asked = true; figure(MINE.body, 25, poses, floor, `seat-${seated[MINE.person].table}.pose`).then((made) => { his = made; made.whole.matrixAutoUpdate = false; made.whole.visible = false; scene.add(made.whole); }).catch((e: unknown) => { console.warn("no gun on the bike", String(e)); }); };
  cars.setGeometryIdAt(0, shapeAt[0]);
  shade.setGeometryIdAt(0, shadeAt[1]);
  cars.visible = shade.visible = false;
  return (dt: number, p: Riding | null): void => {
    if ((p !== null) !== shown) { shown = p !== null; cars.setVisibleAt(0, shown); shade.setVisibleAt(0, shown); cars.visible = shade.visible = shown; if (p) { me.move = start(p.face, 0); me.move.down = 1; me.v = pull = 0; } else { crew.begin(); if (his) his.whole.visible = false; } }
    if (!p || !dt) return;
    pull += ((p.ahead - me.v) / dt - pull) * (1 - Math.exp(-SMOOTH * dt));
    me.v = p.ahead;
    me.paint.set(p.paint ?? paint);
    me.x = p.x;
    me.y = p.y;
    me.move = travel(me.move, p.face, Math.max(0, p.ahead), pull, dt);
    crew.begin();
    crew.step(me, pull, dt);
    const { tip, lift } = nodded(knock, p.nod);
    place.compose(at.set(p.x, p.z + 0.02 + lift, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), one).multiply(dive.makeRotationX(tip)).multiply(tilt.makeRotationZ(p.lean - me.move.down * 0.06));
    cars.setMatrixAt(0, place);
    shade.setMatrixAt(0, place);
    shade.visible = uni.uNight.value < 0.8;
    cars.setColorAt(0, tone.set(packed(me.paint), me.move.roll, steer(me.move, base), crew.wind(me)) as unknown as THREE.Color);
    const arms = hold.astride !== null;
    if (arms && !asked) alone();
    if (his) his.whole.visible = arms;
    if (!arms || !his) { crew.show(me, place); return; }
    const [first, count, , phase] = actOf(me.move, bends);
    floor.value = p.z;
    his.whole.matrix.copy(place);
    his.play([first, count, 0, 0], phase);
  };
};
