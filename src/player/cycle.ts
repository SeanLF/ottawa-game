import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { AGAIN, company } from "../people/bodies";
import { uni } from "../core/core";
import { past } from "../core/past";
import { actOf, start, steer, travel } from "../people/motion";
import { type Figure, figure, MINE } from "./figure";
import { mixture, who, years } from "../you/who";
import { hold } from "./hold";
import { type Cyclist, riders } from "../traffic/riders";
import { nodded } from "../rides/knock.ts";
import type { Drop } from "../fly/chute.ts";
import type { Stage } from "../fly/stage.ts";
import type { Footing } from "../rides/needs.ts";
import { tipped, type Turned } from "../tricks/rules.ts";
import type { Wheels } from "./move.ts";
import { garage, packed, type Vehicle } from "../traffic/wheels";

export interface Riding {
  x: number;
  y: number;
  z: number;
  face: number;
  lean: number;
  ahead: number;
  down: number;
  jolt: number;
  nod: number;
  beat: number;
  stop: number;
  on: Footing | null;
  bend: number;
  line: number;
  sits?: { down: number; low: number; z: number; high: number } | null;
  under: (x: number, y: number) => number;
  paint?: string /** Up or down through the air, in m/s. */;
  rise?: number /** He has fallen off, and it lies so far over. */;
  empty?: { roll: number } | null /** He falls and nothing holds him. */;
  falls?: boolean /** A long fall, with or without the parachute. */;
  drop?: Drop | null /** He crouches to go up, is just off, or has just landed. */;
  stage?: Stage | null /** He looks out of it with his own eyes, so he himself is not drawn. */;
  within?: boolean /** Where his eyes are in the scene, while he sees himself with them. */;
  sees?: THREE.Vector3 | null /** Something is in his hands. */;
  holds?: boolean /** What he does on it that is more than riding. */;
  trick?: Turned | null;
}
export type Drawer = (dt: number, p: Riding | null) => void;
const SMOOTH = 8;
export const cycle = async (
  scene: THREE.Scene,
  { model = "bike-hybrid", paint = "#2f6f73", then, knock }: Pick<Wheels, "model" | "paint" | "then" | "knock">,
): Promise<Drawer> => {
  const [people, crew, bikes] = await Promise.all([
      company(scene),
      riders(scene),
      fetch("/models/rides/bikes-2.json").then((r) => {
        if (!r.ok) throw new Error(`bikes-2.json ${r.status}`);
        return r.json() as Promise<Vehicle[]>;
      }),
    ]),
    make = bikes.find((b) => b.id === model),
    early = then && bikes.find((b) => b.id === then.model),
    /** A child has no seat there: it is always drawn by itself. */ seatOf = (): number =>
      Math.max(
        0,
        people.list.findIndex((p) => p.id === who()),
      );
  if (!make) throw new Error(`no ${model}`);
  const yard = await garage(
      scene,
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
      early ? [make, early] : [make],
      1,
      false,
    ),
    { cars, shade, shapeAt, shadeAt } = yard,
    baseOf = (v: Vehicle): number => v.base ?? (v.front - v.rear) * 0.6;
  const me: Cyclist = {
    x: 0,
    y: 0,
    kind: 0,
    v: 0,
    paint: new THREE.Color(paint),
    draw: 0,
    look: 0,
    move: start(0, 0),
    rider: { who: seatOf(), own: MINE.own, slot: -1, shape: 0, shell: 0 },
    yard,
  };
  const place = new THREE.Matrix4(),
    tilt = new THREE.Matrix4(),
    dive = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    at = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0),
    tone = new THREE.Vector4();
  let shown = false,
    pull = 0,
    his: Figure | null = null,
    asked = false,
    base = baseOf(make);
  const floor = { value: 0 },
    { rows, people: seated } = people.seats,
    bendsOf = (v: Vehicle) => rows[(v.fit ?? "upright") as keyof typeof rows],
    poses = Math.max(...Object.values(rows).flatMap(({ ride, stop }) => [ride[0] + ride[1], stop[0] + stop[1]]));
  /** In the crowd he cannot hold a gun, and nobody there has a face that he put together: then he is drawn by himself, on the same poses. */
  const alone = (): void => {
    asked = true;
    figure(MINE.body, 25, poses, floor, `seat-${seated[MINE.person].table}.pose`, false, false, false, "ride")
      .then((made) => {
        his = made;
        made.whole.matrixAutoUpdate = false;
        made.whole.visible = false;
        scene.add(made.whole);
      })
      .catch((e: unknown) => {
        console.warn("no gun on the bike", String(e));
        setTimeout(() => {
          asked = false;
        }, AGAIN);
      });
  };
  let bends = bendsOf(make);
  /** In the 1890s he rides a bicycle of that time. */
  const mounts = (kind: number): void => {
    const v = yard.list[kind];
    me.kind = kind;
    base = baseOf(v);
    bends = bendsOf(v);
    cars.setGeometryIdAt(0, shapeAt[kind * 2]);
    shade.setGeometryIdAt(0, shadeAt[kind * 2 + 1]);
  };
  mounts(0);
  cars.visible = shade.visible = false;
  return (dt: number, p: Riding | null): void => {
    if ((p !== null) !== shown) {
      shown = p !== null;
      cars.setVisibleAt(0, shown);
      shade.setVisibleAt(0, shown);
      cars.visible = shade.visible = shown;
      if (p) {
        me.move = start(p.face, 0);
        me.move.down = 1;
        me.v = pull = 0;
      } else {
        crew.begin();
        if (his) his.whole.visible = false;
      }
    }
    if (!p || !dt) return;
    const old = early && past() ? 1 : 0;
    if (old !== me.kind) mounts(old);
    pull += ((p.ahead - me.v) / dt - pull) * (1 - Math.exp(-SMOOTH * dt));
    me.v = p.ahead;
    me.paint.set(p.paint ?? (old && then ? then.paint : paint));
    me.x = p.x;
    me.y = p.y;
    me.move = travel(me.move, p.face, Math.max(0, p.ahead), pull, dt);
    if (me.rider) me.rider.who = seatOf();
    crew.begin();
    crew.step(me, pull, dt);
    const { tip, lift } = nodded(knock, p.nod),
      rears = p.trick?.pitch ?? 0,
      { ahead, up: high } = tipped(make.id === "bike-cargo" ? "cargo" : "bike", rears),
      roll = p.empty ? p.empty.roll : p.lean - me.move.down * 0.06;
    place
      .compose(
        at.set(p.x + Math.cos(p.face) * ahead, p.z + 0.02 + lift + high, -p.y - Math.sin(p.face) * ahead),
        turn.setFromAxisAngle(up, p.face + (p.trick?.spin ?? 0) + Math.PI / 2),
        one.setScalar(years().size),
      )
      .multiply(dive.makeRotationX(tip - rears - (p.trick?.rocks ?? 0)))
      .multiply(tilt.makeRotationZ(roll));
    cars.setMatrixAt(0, place);
    shade.setMatrixAt(0, place);
    shade.visible = uni.uNight.value < 0.8;
    cars.setColorAt(
      0,
      tone.set(packed(me.paint), me.move.roll, steer(me.move, base), crew.wind(me)) as unknown as THREE.Color,
    );
    const arms = !p.empty && (hold.astride !== null || mixture());
    if (arms && !asked) alone();
    if (his) his.whole.visible = arms;
    if (p.empty) return;
    if (!arms || !his) {
      crew.show(me, place);
      return;
    }
    const [first, count, , phase] = actOf(me.move, bends);
    floor.value = p.z;
    his.whole.matrix.copy(place);
    his.play([first, count, 0, 0], phase);
  };
};
