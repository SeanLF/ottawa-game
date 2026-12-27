import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core/core";
import type { Drawer } from "../player/cycle";
import { type Act, dark, dress, figure } from "../player/figure";
import { helmet } from "../player/helmet";
import type { Wheels } from "../player/move.ts";
import { tipped } from "../tricks/rules.ts";
import { nodded } from "./knock.ts";
import {
  CREAM,
  coat,
  engine,
  FRONT,
  frame,
  HEAD,
  lens,
  lines,
  plate,
  R,
  RAKE,
  REAR,
  seat,
  steered,
  tail,
  wheel,
} from "./roadster.ts";
import { away, type Loose, loose } from "./runaway.ts";

interface About {
  id: string;
  poses: string;
  bones: number;
  frames: number;
  head: number;
  acts: Record<"rides" | "stands" | "falls", Act>;
}
const GREEN = "#1f4a3b",
  BLEND = 0.12,
  REBOUND = 5,
  REAR_UP = 0.24;
const BEAM = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -6,
  polygonOffsetUnits: -12,
  uniforms: { uNight: uni.uNight },
  vertexShader:
    "varying vec2 p; void main() { p = vec2(uv.y, uv.x - 0.5); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader:
    "uniform float uNight; varying vec2 p; void main() { float side = abs(p.y) * 2.0, a = smoothstep(0.0, 0.3, p.x) * pow(1.0 - p.x, 1.2) * smoothstep(1.0, 0.05, side / (0.35 + 0.65 * p.x)); gl_FragColor = vec4(vec3(1.0, 0.9, 0.74) * a * 0.75 * uNight, 1.0); }",
});
/** An upright roadster of no make: he leans it over, it lifts its front on full gas, and a hard wall throws him off it. */
export const motorcycle = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { limit } = row;
  if (!limit) throw new Error(`${row.label} has no limit`);
  const { id, poses, bones, frames, head, acts }: About = await fetch("/models/folk/me-motorcycle-1.json").then((r) => {
      if (!r.ok) throw new Error(`me-motorcycle-1.json ${r.status}`);
      return r.json();
    }),
    floor = { value: 0 },
    more = { uFloor: floor },
    me = await figure(id, bones, frames, floor, poses, true, false, false, "real");
  const skin = (roughness: number, metalness: number) =>
      dress(
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: THREE.DoubleSide }),
        false,
        more,
        false,
      ),
    dull = skin(0.62, 0.1),
    bright = skin(0.22, 0.75),
    gloss = skin(0.24, 0.1),
    paint = skin(0.24, 0.1),
    cast = dress(dark(), true, more, false),
    cap = await helmet(me, head, "bowl", [CREAM], [gloss, cast]);
  const put = (g: THREE.BufferGeometry, m: THREE.Material, into: THREE.Object3D): void => {
    for (const one of [m, cast]) {
      const mesh = new THREE.Mesh(g, one);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      into.add(mesh);
    }
  };
  const all = new THREE.Group(),
    rider = new THREE.Group(),
    bike = new THREE.Group(),
    held = new THREE.Group(),
    steer = new THREE.Group(),
    fork = new THREE.Group(),
    wheels = [new THREE.Group(), new THREE.Group()],
    tyres = [wheel(0.047), wheel(0.058)],
    motor = engine(),
    tubes = frame(),
    front = steered();
  put(mergeGeometries([...motor.dull, ...tubes.dull]), dull, bike);
  put(mergeGeometries([...motor.bright, ...tubes.bright]), bright, bike);
  put(coat(), paint, bike);
  put(lines(), gloss, bike);
  put(seat(), dull, bike);
  put(mergeGeometries(front.dull), dull, fork);
  put(mergeGeometries(front.bright), bright, fork);
  wheels.forEach((w, k) => {
    put(tyres[k].dull, dull, w);
    put(tyres[k].bright, bright, w);
    w.position.set(k ? REAR : FRONT, R, 0);
  });
  const glows = new THREE.MeshBasicMaterial({ color: 0x7a1510 }),
    beam = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 26)
        .rotateX(-Math.PI / 2)
        .rotateY(-Math.PI / 2)
        .translate(FRONT + 12.8, 0.03, 0),
      BEAM,
    );
  fork.add(new THREE.Mesh(lens(), new THREE.MeshBasicMaterial({ color: 0xfff4dc })), wheels[0]);
  bike.add(new THREE.Mesh(tail(), glows), new THREE.Mesh(plate(), dull), wheels[1], steer);
  fork.position.set(-HEAD[0], -HEAD[1], 0);
  steer.position.set(HEAD[0], HEAD[1], 0);
  steer.add(fork);
  beam.frustumCulled = false;
  beam.renderOrder = 12;
  me.whole.rotation.y = Math.PI / 2;
  held.position.x = REAR;
  bike.position.x = -REAR;
  rider.position.x = -REAR;
  rider.add(me.whole);
  held.add(bike, rider);
  all.name = "motorcycle";
  all.visible = false;
  all.add(held, beam);
  scene.add(all);
  const up = new THREE.Vector3(0, 1, 0),
    ahead = new THREE.Vector3(1, 0, 0),
    across = new THREE.Vector3(0, 0, 1),
    axis = new THREE.Vector3(-Math.sin(RAKE), Math.cos(RAKE), 0),
    way = new THREE.Quaternion(),
    dive = new THREE.Quaternion(),
    roll = new THREE.Quaternion();
  let rush = 0,
    was = 0,
    slope = 0,
    rears = 0,
    low = 0,
    foot = 1,
    bent = 0,
    own: Loose | null = null;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) {
      own = null;
      return;
    }
    paint.color.set(p.paint || row.paint || GREEN);
    const speed = Math.abs(p.ahead),
      c = Math.cos(p.face),
      s = Math.sin(p.face),
      ease = (rate: number) => (dt ? 1 - Math.exp(-rate * dt) : 1),
      rise = THREE.MathUtils.clamp(
        (p.under(p.x + c * 0.7, p.y + s * 0.7) - p.under(p.x - c * 0.7, p.y - s * 0.7)) / 1.4,
        -0.5,
        0.5,
      ),
      since = p.down ? limit.down - p.down : 0;
    if (dt) {
      rush += ((p.ahead - was) / dt - rush) * ease(8);
      was = p.ahead;
    }
    slope += (rise - slope) * ease(10);
    rears +=
      (Number(!p.down && rush > row.push * 0.72 && p.ahead > 1.5 && p.ahead < 15) * REAR_UP * (1 - speed / 20) -
        rears) *
      ease(rears > 0.02 ? 4 : 3);
    low += (THREE.MathUtils.clamp((speed - 6) / 26, 0, 1) - low) * ease(3);
    foot += (Number(speed < 0.6) - foot) * ease(9);
    bent += (THREE.MathUtils.clamp(p.lean / row.lean, -1, 1) - bent) * ease(9);
    if (!p.down) own = null;
    else if (!own) own = loose(p.x, p.y, c * (p.jolt ? -REBOUND : speed), s * (p.jolt ? -REBOUND : speed));
    if (own && dt) away(own, since, p, dt);
    const { tip, lift } = nodded(row.knock, p.nod),
      thrown = own ? Math.min(1, since / 0.35, p.down / 0.5) : 0,
      ox = own ? own.x - p.x : 0,
      oy = own ? own.y - p.y : 0;
    floor.value = p.z;
    const { trick } = p,
      stunt = trick?.pitch ?? 0,
      on = tipped("motorcycle", stunt);
    rider.visible = !p.empty;
    all.position.set(p.x, p.z, -p.y);
    way.setFromAxisAngle(up, p.face);
    all.quaternion.copy(way).multiply(dive.setFromAxisAngle(across, Math.atan(slope)));
    held.quaternion
      .setFromAxisAngle(ahead, own ? 0 : p.empty ? p.empty.roll : p.lean + foot * -0.07)
      .multiply(
        roll.setFromAxisAngle(
          across,
          own
            ? 0
            : stunt
              ? stunt
              : rears + (trick?.rocks ?? 0) - tip - THREE.MathUtils.clamp(-rush / row.brake, 0, 1) * 0.035,
        ),
      );
    held.position.set(REAR * Math.cos(stunt) + on.ahead, own ? 0 : lift + REAR * Math.sin(stunt) + on.up, 0);
    bike.position.set(-REAR + ox * c + oy * s, thrown * 0.16, ox * s - oy * c);
    bike.rotation.set(thrown * 1.32, thrown * 0.5, 0);
    steer.quaternion.setFromAxisAngle(axis, own ? 0.5 : (-bent * 0.42) / Math.max(1, speed * 0.45));
    wheels[0].rotation.z -= ((p.ahead * dt) / R) * (rears > 0.06 ? 0.9 : 1);
    wheels[1].rotation.z -= (p.ahead * dt) / R;
    glows.color.setHex(rush < -2 || speed < 0.3 ? 0xff3a24 : 0x7a1510);
    beam.visible = uni.uNight.value > 0.05 && !own;
    if (own) {
      const mix = Math.min(1, since / BLEND, p.down / BLEND);
      me.play(acts.rides, 0, acts.falls, Math.min(acts.falls[1] - 1.001, since * acts.falls[2]), mix);
    } else me.play(acts.rides, low * (acts.rides[1] - 1.001), acts.stands, 0, foot * foot * (3 - 2 * foot));
    cap.sit(0);
  };
};
