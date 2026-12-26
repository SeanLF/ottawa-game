import * as THREE from "three";
import { me, uni } from "../core";
import type { Drawer } from "../player/cycle";
import { type Act, dark, dress, figure } from "../player/figure";
import { ROWS } from "../seats/rest.ts";
import { FIGHTER, KINDS } from "../planes/hull.ts";
import { about } from "../rides/board";
import { colourOf } from "../planes/coats";
import { jet as his } from "../planes/jet";
import { clear, paint } from "../planes/look";
import { kinds, shared } from "../planes/shapes";
import type { Flyer } from "./flight.ts";
import { aloft, eased } from "./parts";

/** From this height up the wheels are in, in metres; in the air the nose is a little higher than the way it goes. */
const WHEELS = 45, NOSE = 0.045, RUNS = 2, OUT = 1, STILL: Act = [1, 1, 0, 0], /** How far his seat is under his eyes. */ SEAT = 0.8, LONG = 3.4;
/** Fire behind an engine: blue at its mouth, then orange, then nothing. */
const flame = (): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(0.05, 1, 1, 14, 6, true).rotateZ(Math.PI / 2).translate(-0.5, 0, 0), at = g.attributes.position, c = new THREE.Color(), rgb = new Float32Array(at.count * 3);
  for (let k = 0; k < at.count; k += 1) { const s = -at.getX(k); c.setRGB(0.55, 0.62, 1).lerp(new THREE.Color(1, 0.42, 0.1), Math.min(1, s * 2.2)).multiplyScalar(0.9 * (1 - s) ** 1.4); rgb.set([c.r, c.g, c.b], k * 3); }
  return g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
};
/** The airliner he took, in the paint it had. */
export const jet = async (scene: THREE.Scene, _row: Flyer): Promise<Drawer> => {
  const floor = { value: 0 }, all = new THREE.Group(), shapes = await kinds(), made = shapes.map((kind, n) => {
    const g = shared(kind.body), body = new THREE.InstancedMesh(g, paint(kind, ["airliner", "turboprop", "small", "fighter"][n]), 1), shade = new THREE.Mesh(g, dress(dark(), true, { uFloor: floor }, false)), coat = new THREE.InstancedBufferAttribute(new Float32Array(4), 4), whole = new THREE.Group();
    g.setAttribute("coat", coat);
    body.setMatrixAt(0, new THREE.Matrix4());
    body.frustumCulled = shade.frustumCulled = false;
    body.receiveShadow = shade.receiveShadow = true;
    whole.add(body, shade);
    all.add(whole);
    return { whole, coat };
  });
  const { glass, fires = [] } = shapes[FIGHTER], { id, bones } = await about(), him = await figure(id, bones, ROWS, floor, "me-sits-2", false, false, false, "real"), canopy = new THREE.Mesh(glass, clear()), hot = flame(), heat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), tails = fires.map(([x, y, z]) => { const m = new THREE.Mesh(hot, heat); m.position.set(x, y, z); return m; }), [ahead, high] = KINDS[FIGHTER].seat;
  him.whole.position.set(ahead - 0.1, high - SEAT, 0);
  him.whole.rotation.y = Math.PI / 2;
  canopy.renderOrder = 9;
  made[FIGHTER].whole.add(him.whole, ...tails, canopy);
  all.name = "my jet";
  all.visible = false;
  scene.add(all);
  let nose = 0, burns = 0, sat = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    const kind = his.now?.kind ?? 0, tone = colourOf(his.now?.coat ?? 0.3, me.dream > 0.5), { down, lift, pitch } = his.run;
    made.forEach(({ whole, coat }, n) => { whole.visible = n === kind; if (n === kind) { coat.setXYZW(0, tone.r, tone.g, tone.b, RUNS + (lift < WHEELS ? OUT : 0) + (his.now?.marks ?? 0) * 4); coat.needsUpdate = true; } });
    nose += ((down ? 0 : NOSE) - nose) * (1 - Math.exp(-2 * dt));
    burns += (Number(his.run.burns) - burns) * eased(his.run.burns ? 9 : 5, dt);
    if (kind === FIGHTER) him.play(STILL, 0);
    tails.forEach((m, k) => { const r = fires[k][3], t = uni.uT.value; m.visible = burns > 0.03; m.scale.set(LONG * burns * (0.94 + 0.05 * Math.sin(t * 53 + k * 2) + 0.03 * Math.sin(t * 91)), r * (0.8 + 0.2 * burns), r * (0.8 + 0.2 * burns)); });
    floor.value = p.under(p.x, p.y);
    const { sits = [0, 0] } = shapes[kind];
    sat += (Number(down) - sat) * eased(3, dt);
    aloft(all, p, pitch + nose + sits[0] * sat, p.lean, -sits[1] * sat);
  };
};
