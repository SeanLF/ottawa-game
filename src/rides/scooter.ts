import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Drawer } from "../player/cycle";
import { type Act, dark, dress, figure } from "../player/figure";
import type { Wheels } from "../player/move.ts";
import { tipped } from "../tricks/rules.ts";
import { bent } from "../tricks/tuck.ts";
import { nodded } from "./knock.ts";
import { soft, tinted } from "./parts";
import { years } from "../you/who";

interface About {
  id: string;
  poses: string;
  bones: number;
  frames: number;
  leans: number;
  kick: Act;
}
const R = 0.1,
  REAR = -0.42,
  FRONT = 0.5,
  TOP = 0.11,
  METAL = 0xaab2b4,
  DARK = 0x26292b,
  DECK = 0x3f7f74,
  BRIGHT = 0xe0a13c,
  GLIDE = 2.4;
const HEAD = new THREE.Vector3(0.455, 0.2, 0),
  BAR = new THREE.Vector3(0.4, 1.03, 0),
  up = new THREE.Vector3(0, 1, 0);
const between = (a: THREE.Vector3, b: THREE.Vector3, r: number, colour: number) => {
  const d = b.clone().sub(a);
  return tinted(
    new THREE.CylinderGeometry(r, r, d.length(), 14)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()))
      .translate(...a.clone().add(b).multiplyScalar(0.5).toArray()),
    colour,
  );
};
const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const deck = () =>
  mergeGeometries([
    tinted(soft(0.56, 0.028, 0.135, 0.012).translate(-0.03, TOP - 0.016, 0), DECK),
    tinted(soft(0.48, 0.006, 0.112, 0.002).translate(-0.03, TOP - 0.001, 0), DARK),
    between(at(0.24, TOP - 0.016, 0), HEAD, 0.021, DECK),
    ...[-1, 1].map((s) => between(at(-0.29, TOP - 0.02, s * 0.045), at(REAR, R, s * 0.032), 0.01, METAL)),
    tinted(
      new THREE.CylinderGeometry(R + 0.014, R + 0.014, 0.046, 16, 1, true, 1.75, 1.75)
        .rotateX(Math.PI / 2)
        .translate(REAR, R, 0),
      METAL,
    ),
  ]);
const steer = () =>
  mergeGeometries([
    between(HEAD.clone().lerp(BAR, -0.06), HEAD.clone().lerp(BAR, 0.2), 0.026, DARK),
    between(HEAD, BAR, 0.016, METAL),
    between(BAR.clone().setZ(-0.235), BAR.clone().setZ(0.235), 0.012, METAL),
    ...[-1, 1].flatMap((s) => [
      between(BAR.clone().setZ(s * 0.13), BAR.clone().setZ(s * 0.245), 0.018, BRIGHT),
      between(at(HEAD.x + 0.004, HEAD.y - 0.02, s * 0.034), at(FRONT, R, s * 0.034), 0.011, METAL),
    ]),
    tinted(soft(0.03, 0.036, 0.05, 0.01).translate(BAR.x + 0.03, BAR.y - 0.07, 0), DARK),
  ]);
const wheel = () =>
  mergeGeometries([
    tinted(new THREE.TorusGeometry(R - 0.013, 0.013, 10, 32), DARK),
    tinted(new THREE.CylinderGeometry(R - 0.014, R - 0.014, 0.012, 28).rotateX(Math.PI / 2), 0xe9e2d2),
    ...[0, 1, 2].map((k) =>
      tinted(new THREE.BoxGeometry(0.024, (R - 0.02) * 2, 0.018).rotateZ((k * Math.PI) / 3), METAL),
    ),
  ]);
export const scooter = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { id, poses, bones, frames, leans, kick }: About = await fetch("/models/folk/me-scooter.json").then((r) => {
    if (!r.ok) throw new Error(`me-scooter.json ${r.status}`);
    return r.json();
  });
  const floor = { value: 0 },
    me = await figure(id, bones, frames, floor, poses, false, true, false, "ride"),
    knees = bent(poses, bones),
    all = new THREE.Group(),
    under = new THREE.Group(),
    front = new THREE.Group(),
    tail = new THREE.Group(),
    plank = new THREE.Group(),
    wheels = [new THREE.Group(), new THREE.Group()],
    stance: Act = [0, leans, 0, 0],
    tip = new THREE.Quaternion(),
    ahead = new THREE.Vector3(1, 0, 0),
    side = new THREE.Vector3(0, 0, 1),
    dive = new THREE.Quaternion();
  const put = (g: THREE.BufferGeometry, into: THREE.Group) => {
      const solid = new THREE.Mesh(
          g,
          dress(
            new THREE.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.5,
              metalness: 0.15,
              side: THREE.DoubleSide,
            }),
            false,
            { uFloor: floor },
            false,
          ),
        ),
        shade = new THREE.Mesh(g, dress(dark(), true, { uFloor: floor }, false));
      solid.receiveShadow = shade.receiveShadow = true;
      into.add(solid, shade);
    },
    round = wheel();
  put(deck(), plank);
  put(steer(), front);
  for (const w of wheels) put(round, w);
  const lamp = new THREE.Mesh(
    new THREE.CircleGeometry(0.014, 16).rotateY(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xfff0cc }),
  );
  lamp.position.set(BAR.x + 0.047, BAR.y - 0.07, 0);
  wheels[0].position.set(FRONT, R, 0);
  wheels[1].position.set(REAR, R, 0);
  front.add(lamp, wheels[0]);
  tail.position.x = HEAD.x;
  plank.position.x = -HEAD.x;
  plank.add(wheels[1]);
  tail.add(plank);
  under.add(front, tail);
  all.name = "scooter";
  all.visible = false;
  all.add(me.whole, under);
  scene.add(all);
  let was = 0,
    rush = 0,
    beat = 0,
    mix = 0,
    rest = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    if (dt) {
      rush += (Math.max(-1, Math.min(1, (p.ahead - was) / dt / row.push)) - rush) * (1 - Math.exp(-6 * dt));
      was = p.ahead;
    }
    const going = p.ahead > 0.4 && rush > -0.12,
      eager = rush > 0.22,
      before = beat;
    rest = eager ? 0 : rest + dt;
    const kicks = going && (eager || rest % (GLIDE * 2) > GLIDE);
    if (mix > 0.02 || kicks)
      beat = (beat + (dt * kick[2] * Math.max(0.85, Math.min(1.5, p.ahead / 3.6))) / kick[1]) % 1;
    if (!kicks && mix < 0.02) beat = 0;
    const ending = !kicks && (beat < before || beat > 0.9 || beat < 0.05);
    mix = Math.max(0, Math.min(1, mix + (dt / 0.22) * (kicks ? 1 : ending || !going ? -1 : 0)));
    floor.value = p.z;
    const { tip: dip, lift } = nodded(row.knock, p.nod);
    const { trick } = p,
      rears = trick?.pitch ?? 0,
      on = tipped("scooter", rears);
    all.scale.setScalar(years().size);
    all.position.set(p.x + Math.cos(p.face) * on.ahead, p.z + lift + on.up, -p.y - Math.sin(p.face) * on.ahead);
    all.quaternion
      .setFromAxisAngle(up, p.face + (trick?.spin ?? 0))
      .multiply(dive.setFromAxisAngle(side, rears + (trick?.rocks ?? 0) - dip))
      .multiply(tip.setFromAxisAngle(ahead, p.empty ? p.empty.roll : p.lean * 0.55));
    tail.rotation.y = trick?.yaw ?? 0;
    me.whole.visible = !p.empty;
    for (const w of wheels) w.rotation.z -= (p.ahead * dt) / R;
    front.rotation.y = (-p.lean * 0.5) / Math.max(1, Math.abs(p.ahead) * 0.5);
    const stands = Math.max(0, Math.min(leans - 1.001, ((p.lean / row.lean + 1) / 2) * (leans - 1)));
    me.play(stance, stands, kick, beat * kick[1], mix * mix * (3 - 2 * mix), knees(Math.round(stands), trick));
  };
};
