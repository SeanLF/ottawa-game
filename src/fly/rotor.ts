import type * as THREE from "three";
import type { Drawer } from "../player/cycle";
import { aloft } from "./parts";
import { rotorShape } from "./rotor-shape";
import { rotor } from "./rotor-rules.ts";
export const helicopter = (id: string) => async (scene: THREE.Scene): Promise<Drawer> => {
  const row = rotor.kinds.find((k) => k.id === id); if (!row) throw Error(`no helicopter ${id}`);
  const model = rotorShape(row.paint); model.whole.visible = false; scene.add(model.whole);
  return (dt, p) => { model.whole.visible = p !== null; if (!p) return; aloft(model.whole, p, -Math.min(0.32, p.ahead / 150), p.lean, 0); model.spin(dt); };
};
