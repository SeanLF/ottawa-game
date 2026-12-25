import * as THREE from "three";
import { me } from "../core";
import type { Drawer } from "../player/cycle";
import { dark, dress } from "../player/figure";
import { colourOf } from "../planes/coats";
import { jet as his } from "../planes/jet";
import { paint } from "../planes/look";
import { kinds } from "../planes/shapes";
import type { Flyer } from "./flight.ts";
import { aloft } from "./parts";

/** From this height up the wheels are in, in metres; in the air the nose is a little higher than the way it goes. */
const WHEELS = 45, NOSE = 0.045, RUNS = 2, OUT = 1;
/** The airliner he took, in the paint it had. */
export const jet = async (scene: THREE.Scene, _row: Flyer): Promise<Drawer> => {
  const floor = { value: 0 }, all = new THREE.Group(), made = kinds().slice(0, 2).map((kind, n) => {
    const g = kind.body.clone(), body = new THREE.InstancedMesh(g, paint(kind, ["airliner", "turboprop"][n]), 1), shade = new THREE.Mesh(g, dress(dark(), true, { uFloor: floor }, false)), coat = new THREE.InstancedBufferAttribute(new Float32Array(4), 4), whole = new THREE.Group();
    g.setAttribute("coat", coat);
    body.setMatrixAt(0, new THREE.Matrix4());
    body.frustumCulled = shade.frustumCulled = false;
    body.receiveShadow = shade.receiveShadow = true;
    whole.add(body, shade);
    all.add(whole);
    return { whole, coat };
  });
  all.name = "my jet";
  all.visible = false;
  scene.add(all);
  let nose = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    const kind = his.now?.kind ?? 0, tone = colourOf(his.now?.coat ?? 0.3, me.dream > 0.5), { down, lift, pitch } = his.run;
    made.forEach(({ whole, coat }, n) => { whole.visible = n === kind; if (n === kind) { coat.setXYZW(0, tone.r, tone.g, tone.b, RUNS + (lift < WHEELS ? OUT : 0) + (his.now?.marks ?? 0) * 4); coat.needsUpdate = true; } });
    nose += ((down ? 0 : NOSE) - nose) * (1 - Math.exp(-2 * dt));
    floor.value = p.under(p.x, p.y);
    aloft(all, p, pitch + nose, p.lean, 0);
  };
};
