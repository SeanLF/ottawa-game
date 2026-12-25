import * as THREE from "three";
import { uni } from "../core";
import type { Drawer } from "../player/cycle";
import type { Flyer } from "./flight.ts";
import { aloft, eased, flying, slope } from "./parts";

const MIDDLE = 1, FLAT = 1.36, FROM = 4, TO = 24, KICKS = 2.2;
/** Nothing but himself: upright while he hovers, stretched out like a diver when he is fast. */
export const arms = async (scene: THREE.Scene, row: Flyer): Promise<Drawer> => {
  const floor = { value: 0 }, { me, acts } = await flying(floor), all = new THREE.Group(), body = new THREE.Group(), last = acts.arms[1] - 1.001;
  me.whole.position.y = -MIDDLE;
  body.add(me.whole);
  all.add(body);
  all.name = "flying";
  all.visible = false;
  scene.add(all);
  let long = 0, tip = 0, drop = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) { long = 0; return; }
    const t = uni.uT.value, much = THREE.MathUtils.smoothstep(p.ahead, FROM, TO);
    long += (much - long) * eased(4, dt);
    drop += (Number(p.falls ?? false) - drop) * eased(9, dt);
    tip += (slope(p, 9) * long - tip) * eased(6, dt);
    floor.value = p.under(p.x, p.y);
    aloft(all, p, tip * (1 - drop) - long * FLAT * (1 - drop) - drop * 0.35, p.lean * (1 - 0.35 * long), MIDDLE + Math.sin(t * 1.7) * row.hover * (1 - long) * (1 - drop));
    me.play(acts.arms, Math.min(last, long * last), acts.falls, (t * KICKS) % 2, drop);
  };
};
