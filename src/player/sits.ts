import * as THREE from "three";
import { idles, ROWS } from "../seats/rest.ts";
import type { Drawer } from "./cycle";
import { type Act, figure } from "./figure";

const STILL: Act = [0, 1, 0, 0];
/** He on a seat: his poses are made for five heights, with the seat itself as the floor of them, so he comes down on it from where he stood. */
export const sits = async (scene: THREE.Scene, id: string, bones: number): Promise<Drawer> => {
  const floor = { value: 0 },
    me = await figure(id, bones, ROWS, floor, "me-sits-2", false, false, false, "real"),
    up = new THREE.Vector3(0, 1, 0),
    row = (k: number): Act => [k, 1, 0, 0];
  let since = 0,
    high = 0.45;
  me.whole.name = "sits";
  me.whole.visible = false;
  scene.add(me.whole);
  return (dt, p) => {
    me.whole.visible = p !== null;
    const now = p?.sits;
    if (!p) {
      since = 0;
      return;
    }
    if (now) high = now.high;
    since = now && now.down === 1 ? since + dt : 0;
    const [from, to, share] = idles(high, since);
    floor.value = now ? now.low : p.z;
    me.whole.position.set(p.x, now ? now.z : p.z, -p.y);
    me.whole.quaternion.setFromAxisAngle(up, p.face + Math.PI / 2);
    if (now && now.down === 1) me.play(row(from), 0, row(to), 0, share);
    else me.play(STILL, 0, row(from), 0, now?.down ?? 0);
  };
};
