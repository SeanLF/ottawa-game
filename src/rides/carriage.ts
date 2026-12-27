import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { company } from "../people/bodies";
import { uni } from "../core/core";
import { footed, rules } from "../old/drawn.ts";
import { type Team, teams } from "../old/teams";
import { MINE } from "../people/mine.ts";
import { mixture, who } from "../you/who";
import type { Drawer } from "../player/cycle";
import { type Figure, figure } from "../player/figure";
import { hold } from "../player/hold";
import { type Wheels, wrap } from "../player/move.ts";
import { taken } from "../player/taken.ts";
import { garage, packed, type Vehicle } from "../traffic/wheels";
import { nodded } from "./knock.ts";

const SMOOTH = 8,
  STEEP = 0.3,
  SLOWEST = 0.8,
  LEADS = 0.9;
/** A cart, wagon or carriage that he drives: the horse that stood before it when he took it, he himself on the box, and runners under it as soon as snow lies. */
export const carriage = async (
  scene: THREE.Scene,
  { model = "cart", paint = "#ffffff", knock }: Wheels,
): Promise<Drawer> => {
  const list = await fetch("/models/rides/drawn-1.json").then((r) => {
      if (!r.ok) throw new Error(`drawn-1.json ${r.status}`);
      return r.json() as Promise<Vehicle[]>;
    }),
    id = model.replace(/-snow$/, ""),
    both = [id, `${id}-snow`].flatMap((name) => list.find((v) => v.id === name) ?? []),
    first = both[0]?.drawn;
  if (both.length < 2 || !first) throw new Error(`no ${id}`);
  const [{ cars, shade, shapeAt, shadeAt }, drives, town] = await Promise.all([
      garage(scene, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), both, 1, false),
      teams(scene),
      company(scene),
    ]),
    seatOf = (): number => town.list.findIndex((p) => p.id === who()),
    spare = drives.harness(first, Math.random),
    box = [{ who: seatOf(), own: MINE.own }],
    empty: typeof box = [],
    floor = { value: 0 },
    sits = [0, 24, 9, 0] as const,
    seat = new THREE.Matrix4();
  const place = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    dive = new THREE.Quaternion(),
    at = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0),
    side = new THREE.Vector3(1, 0, 0),
    tone = new THREE.Vector4(),
    colour = new THREE.Color();
  let his: Figure | null = null,
    asked = false;
  /** In the crowd he cannot hold anything, and nobody there has a face that he put together: then he is drawn by himself, on the same poses. */
  const alone = (): void => {
    asked = true;
    figure(MINE.body, 25, sits[1], floor, "driver-1-Male_Adult.pose", false, false, false, "real")
      .then((made) => {
        his = made;
        made.whole.matrixAutoUpdate = made.whole.visible = false;
        scene.add(made.whole);
      })
      .catch((e: unknown) => {
        console.warn("no weapon on the box", String(e));
      });
  };
  let shown = false,
    kind = 0,
    roll = 0,
    slope = 0,
    faced = 0,
    bends = 0;
  cars.visible = shade.visible = false;
  return (dt, p) => {
    if ((p !== null) !== shown) {
      shown = p !== null;
      cars.setVisibleAt(0, shown);
      shade.setVisibleAt(0, shown);
      cars.visible = shade.visible = shown;
      if (p) {
        faced = p.face;
        bends = 0;
      } else if (his) his.whole.visible = false;
    }
    if (!p) return;
    town.begin();
    kind = footed(kind, uni.uSeason.value.x);
    const own = taken.now,
      team: Team = (own?.model === model && own.team) || spare,
      drawn = both[kind].drawn ?? first,
      lead = drawn.pin ?? drawn.horse,
      c = Math.cos(p.face),
      s = Math.sin(p.face),
      back = p.under(p.x, p.y),
      rise = THREE.MathUtils.clamp((p.under(p.x + c * lead, p.y + s * lead) - back) / lead, -STEEP, STEEP);
    const arms = hold.astride !== null || mixture();
    if (arms && !asked) alone();
    if (his) his.whole.visible = arms;
    box[0].who = seatOf();
    team.sits = arms && his ? empty : box;
    if (dt) {
      const k = 1 - Math.exp(-SMOOTH * dt);
      slope += (rise - slope) * k;
      roll += p.ahead * dt;
      bends +=
        ((wrap(p.face - faced) / dt / Math.max(SLOWEST, Math.abs(p.ahead))) * Math.sign(p.ahead || 1) - bends) * k;
      faced = p.face;
    }
    const { tip, lift } = nodded(knock, p.nod),
      ahead = p.face + THREE.MathUtils.clamp(bends * drawn.horse * LEADS, -rules.turns, rules.turns);
    place.compose(
      at.set(p.x, p.z + 0.02 + lift, -p.y),
      turn.setFromAxisAngle(up, p.face + Math.PI / 2).multiply(dive.setFromAxisAngle(side, tip - Math.atan(slope))),
      one,
    );
    if (arms && his) {
      floor.value = p.z;
      his.whole.matrix.copy(place).multiply(seat.makeTranslation(drawn.at[0], drawn.floor, drawn.seat));
      his.play(sits, (uni.uT.value * sits[2]) % sits[1]);
    }
    drives.show(
      team,
      drawn,
      place,
      p.ahead,
      p.face,
      Math.cos(ahead),
      Math.sin(ahead),
      p.z + p.under(p.x + c * drawn.horse, p.y + s * drawn.horse) - back,
      dt,
    );
    cars.setGeometryIdAt(0, shapeAt[kind * 2]).setMatrixAt(0, place);
    shade.setGeometryIdAt(0, shadeAt[kind * 2 + 1]).setMatrixAt(0, place);
    shade.visible = uni.uNight.value < 0.8;
    cars.setColorAt(0, tone.set(packed(colour.set(p.paint ?? paint)), roll, team.turn, 0) as unknown as THREE.Color);
  };
};
