import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { turningOf } from "../../base/contracts/vehicles.ts";
import { json } from "../../base/core/fetch.ts";
import { uni } from "../../base/core/runtime-globals.ts";
import { bed, hauls } from "../../interface/carried-loads/truck-bed.ts";
import { models } from "../../life/damage/dents-and-panes.ts";
import { pitch, start, steer, sway, travel } from "../../life/people/motion.ts";
import { busModels } from "../../life/public-transport/bus-takeover.ts";
import { decoratedGlow } from "../../life/traffic/decorated-lights.ts";
import { fallbackModel, trafficModels } from "../../life/traffic/detailed-car-rules.ts";
import { lever } from "../../life/traffic/snow-blower.ts";
import { garage, packed, type Vehicle } from "../../life/traffic/vehicle-renderer.ts";
import { beacons } from "../../place/nature/sky/beacons.ts";
import { admired } from "../../place/street/street-life/onlookers.ts";
import { WORKS_LIST, workLights, workModel } from "../../place/street/street-life/works.ts";
import type { Drawer } from "../player/bike-rider.ts";
import { worn } from "../player/current-vehicle.ts";
import { hold } from "../player/held-item.ts";
import type { Wheels } from "../player/move.ts";
import { dressed } from "../police/livery.ts";
import { arm } from "./bell-arm.ts";
import { carBody } from "./car-body.ts";
import { beside, lowered } from "./car-window.ts";
import { nodded } from "./collision-bounce.ts";
import { tucked } from "./stop-arm.ts";

const LISTS = ["index", "school-1", "police-1", "rescue-1", "decorated-1", WORKS_LIST, "apron-2", "machines-4"],
  SMOOTH = 8,
  SLOW = 0.2,
  BRAKES = -0.9;
let makes: Promise<Vehicle[]> | null = null;
const listed = (): Promise<Vehicle[]> =>
  (makes ??= Promise.all(LISTS.map((name) => json<Vehicle[]>(`/models/rides/${name}.json?3`))).then((all) => [
    ...all.flat(),
    ...busModels,
  ]));
export const motor = async (scene: THREE.Scene, { model, paint = "#8d9499", knock }: Wheels): Promise<Drawer> => {
  const make = fallbackModel(trafficModels(await listed()), model);
  if (!make) throw new Error(`no ${model}`);
  dressed(paint);
  const plough = make.lamps !== undefined && make.lamps.length > 0,
    yard = await garage(scene, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [make], 1, plough),
    { cars, shapeAt, harm } = yard,
    base = make.base ?? (make.front - make.rear) * 0.6,
    reach = [make.front * 0.62, make.rear * 0.62];
  const place = new THREE.Matrix4(),
    tilt = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    dive = new THREE.Quaternion(),
    at = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0),
    side = new THREE.Vector3(1, 0, 0),
    tone = new THREE.Vector4(),
    colour = new THREE.Color();
  tucked(cars.geometry, make.id);
  const panes = models.get(make.id)?.panes ?? [],
    glass = beside(panes),
    down = lowered();
  const beaconsAt = turningOf(make.id, make.lamps),
    lamps = beaconsAt?.length ? beacons(scene, 1) : null,
    glows = model === "decorated" ? decoratedGlow(scene) : null,
    body = carBody(scene, yard, make);
  let his: Awaited<ReturnType<typeof arm>> | null = null,
    asked = false;
  let shown = false,
    pull = 0,
    v = 0,
    slope = 0,
    roll = 0,
    move = start(0, 0);
  cars.setGeometryIdAt(0, shapeAt[0]);
  cars.visible = false;
  return (dt, p) => {
    body.begin();
    if ((p !== null) !== shown) {
      shown = p !== null;
      cars.setVisibleAt(0, shown);
      cars.visible = shown;
      if (p) {
        move = start(p.face, 0);
        v = pull = 0;
      } else {
        harm.clean(0);
        his?.(dt, null, null, 0);
      }
    }
    cars.setVisibleAt(0, shown);
    lamps?.begin();
    glows?.begin();
    if (!p) {
      lamps?.end();
      body.end();
      return;
    }
    const c = Math.cos(p.face),
      s = Math.sin(p.face),
      [front, rear] = reach.map((d) => p.under(p.x + c * d, p.y + s * d)),
      rise = THREE.MathUtils.clamp((front - rear) / (reach[0] - reach[1]), -0.35, 0.35),
      k = dt ? 1 - Math.exp(-SMOOTH * dt) : 0;
    if (dt) {
      pull += ((p.ahead - v) / dt - pull) * k;
      v = p.ahead;
      slope += (rise - slope) * k;
      roll += v * dt;
      move = travel(move, p.face, Math.max(0, v), pull, dt);
    }
    const { tip, lift } = nodded(knock, p.nod),
      stops = pull < BRAKES || Math.abs(v) < SLOW;
    place.compose(
      at.set(p.x, p.z + 0.02 + lift, -p.y),
      turn.setFromAxisAngle(up, p.face + Math.PI / 2).multiply(dive.setFromAxisAngle(side, tip - Math.atan(slope))),
      one,
    );
    body.touch(place);
    place.multiply(tilt.makeRotationZ(-sway(move, v))).multiply(tilt.makeRotationX(-pitch(move)));
    const armed = hold.astride !== null && glass >= 0;
    if (armed && !asked) {
      asked = true;
      arm(scene)
        .then((made) => {
          his = made;
        })
        .catch((e: unknown) => {
          console.warn("no arm out of the window", String(e));
        });
    }
    his?.(dt, armed ? place : null, armed ? panes[glass] : null, p.face);
    const flash = lamps ? (model && workModel(model) ? workLights(model, uni.uT.value, false) : beaconsAt) : undefined;
    if (flash) lamps?.put(place, flash);
    lamps?.end();
    if (glows) {
      glows.put(place);
      admired.seen(p.x, p.y);
    }
    cars.setMatrixAt(0, place);
    bed.place.copy(place);
    cars.setColorAt(
      0,
      tone.set(
        harm.stain(0, 0, packed(colour.set(p.paint ?? paint)), armed ? down(worn.harm, glass) : worn.harm, place),
        roll,
        hauls(make.id, steer(move, base)),
        plough ? lever(stops, 1) : stops ? 1 : 0,
      ),
    );
    body.end();
  };
};
