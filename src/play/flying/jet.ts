import * as THREE from "three";
import { share } from "../../base/core/easing.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { moves } from "../../base/drawing/shader-nodes/moving-objects.ts";
import { kinds, shared } from "../../life/aircraft/airframe-geometry.ts";
import { FIGHTER, HELI, KINDS, NAMES } from "../../life/aircraft/helicopter-kinds.ts";
import { clear, paint } from "../../life/aircraft/look.ts";
import { colourOf } from "../../life/aircraft/paint-colours.ts";
import { jet as his } from "../../life/aircraft/parked-aircraft.ts";
import { ROWS } from "../../place/street/sitting/sit-poses.ts";
import type { Drawer } from "../player/bike-rider.ts";
import { type Act, figure } from "../player/figure.ts";
import { about } from "../rides/skateboard.ts";
import type { Flyer } from "./flight-physics.ts";
import { aloft } from "./model-helpers.ts";

const WHEELS = 45,
  NOSE = 0.045,
  RUNS = 2,
  OUT = 1,
  STILL: Act = [1, 1, 0, 0],
  SEAT = 0.8,
  LONG = 3.4;
const flame = (): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(0.05, 1, 1, 14, 6, true).rotateZ(Math.PI / 2).translate(-0.5, 0, 0),
    at = g.attributes.position,
    c = new THREE.Color(),
    rgb = new Float32Array(at.count * 3);
  for (let k = 0; k < at.count; k += 1) {
    const s = -at.getX(k);
    c.setRGB(0.55, 0.62, 1)
      .lerp(new THREE.Color(1, 0.42, 0.1), Math.min(1, s * 2.2))
      .multiplyScalar(0.9 * (1 - s) ** 1.4);
    rgb.set([c.r, c.g, c.b], k * 3);
  }
  return g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
};
const PLATES: readonly {
  at: readonly [number, number, number];
  long: number;
  wide: number;
  opens: number;
  slides?: boolean;
  sweep?: number;
}[] = [
  { at: [-0.9, 3.12, 0], long: 1.9, wide: 1.05, opens: 0.95 },
  ...[1, -1].map((s) => ({
    at: [-4.02, 2.27, s * 3.02] as const,
    long: 1.15,
    wide: 2.9,
    opens: -0.72,
    slides: true,
    sweep: s * 0.19,
  })),
];
export const jet = async (scene: THREE.Scene, _row: Flyer): Promise<Drawer> => {
  const all = new THREE.Group(),
    shapes = await kinds(),
    made = shapes.map((kind, n) => {
      const g = shared(kind.body),
        body = moves(new THREE.InstancedMesh(g, paint(kind, NAMES[n]), 1)),
        coat = new THREE.InstancedBufferAttribute(new Float32Array(4), 4),
        whole = new THREE.Group();
      g.setAttribute("coat", coat);
      body.setMatrixAt(0, new THREE.Matrix4());
      body.computeBoundingSphere();
      body.receiveShadow = true;
      whole.add(body);
      all.add(whole);
      return { whole, coat };
    });
  const { glass, fires = [] } = shapes[FIGHTER],
    { id, bones } = await about(),
    him = await figure(id, bones, ROWS, "me-sits-2", false, false, false, "real"),
    canopy = new THREE.Mesh(glass, clear()),
    hot = flame(),
    heat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    tails = fires.map(([x, y, z]) => {
      const m = new THREE.Mesh(hot, heat);
      m.position.set(x, y, z);
      return m;
    }),
    [ahead, high] = KINDS[FIGHTER].seat;
  him.whole.position.set(ahead - 0.1, high - SEAT, 0);
  him.whole.rotation.y = Math.PI / 2;
  canopy.renderOrder = 9;
  const skin = new THREE.MeshStandardMaterial({ color: 0x858b90, roughness: 0.55, metalness: 0.2 }),
    plates = PLATES.map(({ at, long, wide, sweep = 0 }) => {
      const m = moves(new THREE.Mesh(new THREE.BoxGeometry(long, 0.07, wide).translate(-long / 2, 0, 0), skin));
      m.position.set(...at);
      m.rotation.order = "YZX";
      m.rotation.y = sweep;
      m.visible = false;
      return m;
    });
  made[FIGHTER].whole.add(him.whole, ...tails, canopy, ...plates);
  all.name = "my jet";
  all.visible = false;
  scene.add(all);
  let nose = 0,
    burns = 0,
    sat = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    const kind = his.now?.kind ?? 0,
      tone = colourOf(his.now?.coat ?? 0.3, me.dream > 0.5),
      { down, lift, pitch, aero } = his.run,
      out = aero?.flaps ?? 0;
    made.forEach(({ whole, coat }, n) => {
      whole.visible = n === kind;
      if (n === kind) {
        coat.setXYZW(0, tone.r, tone.g, tone.b, RUNS + (lift < WHEELS ? OUT : 0) + (his.now?.marks ?? 0) * 4);
        coat.needsUpdate = true;
      }
    });
    nose += ((down || kind >= HELI ? 0 : NOSE) - nose) * (1 - Math.exp(-2 * dt));
    burns += (Number(his.run.burns) - burns) * share(his.run.burns ? 9 : 5, dt);
    if (kind === FIGHTER) him.play(STILL, 0);
    plates.forEach((m, k) => {
      const { opens, slides } = PLATES[k];
      m.visible = kind === FIGHTER && out > 0.02;
      m.rotation.z = -opens * out;
      m.scale.x = slides ? Math.max(0.02, out) : 1;
    });
    tails.forEach((m, k) => {
      const r = fires[k][3],
        t = uni.uT.value;
      m.visible = burns > 0.03;
      m.scale.set(
        LONG * burns * (0.94 + 0.05 * Math.sin(t * 53 + k * 2) + 0.03 * Math.sin(t * 91)),
        r * (0.8 + 0.2 * burns),
        r * (0.8 + 0.2 * burns),
      );
    });
    const { sits = [0, 0] } = shapes[kind];
    sat += (Number(down) - sat) * share(3, dt);
    aloft(all, p, pitch + nose + (aero?.nose ?? 0) + sits[0] * sat, p.lean + (aero?.roll ?? 0), -sits[1] * sat);
  };
};
