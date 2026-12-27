import * as THREE from "three";
import { me, uni } from "../core/core";
import type { Drawer } from "../player/cycle";
import { type Act, dark, dress, figure } from "../player/figure";
import { ROWS } from "../seats/rest.ts";
import { FIGHTER, HELI, KINDS, NAMES } from "../planes/hull.ts";
import { about } from "../rides/board";
import { colourOf } from "../planes/coats";
import { jet as his } from "../planes/jet";
import { clear, paint } from "../planes/look";
import { kinds, shared } from "../planes/shapes";
import type { Flyer } from "./flight.ts";
import { aloft, eased } from "./parts";

/** From this height up the wheels are in, in metres; in the air the nose is a little higher than the way it goes. */
const WHEELS = 45,
  NOSE = 0.045,
  RUNS = 2,
  OUT = 1,
  STILL: Act = [1, 1, 0, 0],
  /** How far his seat is under his eyes. */ SEAT = 0.8,
  LONG = 3.4;
/** Fire behind an engine: blue at its mouth, then orange, then nothing. */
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
/** What the fighter puts into the wind to be slow: a plate behind the cockpit, and the flaps behind both wings, which slide out and hang down. Each is drawn from its hinge backwards, in metres. */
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
/** The airliner he took, in the paint it had. */
export const jet = async (scene: THREE.Scene, _row: Flyer): Promise<Drawer> => {
  const floor = { value: 0 },
    all = new THREE.Group(),
    shapes = await kinds(),
    made = shapes.map((kind, n) => {
      const g = shared(kind.body),
        body = new THREE.InstancedMesh(g, paint(kind, NAMES[n]), 1),
        shade = new THREE.Mesh(g, dress(dark(), true, { uFloor: floor }, false)),
        coat = new THREE.InstancedBufferAttribute(new Float32Array(4), 4),
        whole = new THREE.Group();
      g.setAttribute("coat", coat);
      body.setMatrixAt(0, new THREE.Matrix4());
      body.frustumCulled = shade.frustumCulled = false;
      body.receiveShadow = shade.receiveShadow = true;
      whole.add(body, shade);
      all.add(whole);
      return { whole, coat };
    });
  const { glass, fires = [] } = shapes[FIGHTER],
    { id, bones } = await about(),
    him = await figure(id, bones, ROWS, floor, "me-sits-2", false, false, false, "real"),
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
      const m = new THREE.Mesh(new THREE.BoxGeometry(long, 0.07, wide).translate(-long / 2, 0, 0), skin);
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
    burns += (Number(his.run.burns) - burns) * eased(his.run.burns ? 9 : 5, dt);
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
    floor.value = p.under(p.x, p.y);
    const { sits = [0, 0] } = shapes[kind];
    sat += (Number(down) - sat) * eased(3, dt);
    aloft(all, p, pitch + nose + (aero?.nose ?? 0) + sits[0] * sat, p.lean + (aero?.roll ?? 0), -sits[1] * sat);
  };
};
