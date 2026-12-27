import { CatmullRomCurve3, Mesh, MeshStandardMaterial, type Object3D, Quaternion, TubeGeometry, Vector3 } from "three";
import { CANE, STRIDE, tipAt } from "../people/elder.ts";
import { frame } from "../you/fit.ts";
import { type Croucher, croucher, type Sheet } from "./croucher.ts";
import type { Figure } from "./figure.ts";
import type { Jumped, Moved } from "./jumper.ts";

/** What elder.mjs wrote: his bent walk without a cane and with one. */
type Table = Omit<Sheet, "acts"> & Record<"plain" | "cane", Sheet["acts"]>;
/** Up to this pace in m/s he walks like an old man, and from that one on he runs like everybody else. */
const WALKS = 2.4,
  RUNS = 3.2,
  TURNS = 6,
  HAND = frame.bones.indexOf("hand_r"),
  PALM = new Vector3(...frame.his.palm[1]),
  /** Which way the cane points while he runs with it: a little down and ahead. */ CARRIED = new Vector3(
    -0.08,
    -0.45,
    0.89,
  ).normalize(),
  DOWN = new Vector3(0, -1, 0);
const share = (speed: number): number => Math.min(1, Math.max(0, (RUNS - speed) / (RUNS - WALKS)));
const stick = (): Mesh => {
  const line = new CatmullRomCurve3(
      [
        [0, -CANE.long, 0],
        [0, -0.4, 0],
        [0, -0.1, 0],
        [0, -0.03, 0.004],
        [0, 0.005, 0.03],
        [0, 0.004, 0.075],
        [0, -0.022, 0.1],
      ].map(([x, y, z]) => new Vector3(x, y, z)),
      false,
      "catmullrom",
      0.4,
    ),
    made = new Mesh(
      new TubeGeometry(line, 40, 0.011, 8),
      new MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.55 }),
    );
  made.castShadow = true;
  made.visible = false;
  return made;
};
/** The bent back and the short steps of an old man, laid over his own walk. He straightens up when he runs, and his cane goes with him in his hand. */
export const aged = ({ plain, cane, ...rest }: Table, cells: Uint16Array, whole: Object3D) => {
  const walks: Record<"plain" | "cane", Croucher> = {
      plain: croucher({ ...rest, acts: plain }, cells),
      cane: croucher({ ...rest, acts: cane }, cells),
    },
    wood = stick(),
    grip = new Vector3(),
    tip = new Vector3(),
    carried = new Vector3(),
    way = new Quaternion();
  let much = 0,
    now: "plain" | "cane" = "plain",
    goes = false;
  whole.add(wood);
  return {
    /** Which part of a round of two steps is done, or null while he walks like everybody else. */
    phase: (): number | null => (much > 0.5 ? walks[now].phase(false) : null),
    step: (dt: number, base: Moved, speed: number, back: boolean, holds: boolean): Jumped => {
      much += (share(speed) - much) * (1 - Math.exp(-TURNS * dt));
      now = holds ? "cane" : "plain";
      goes = speed > 0.25;
      const out = walks[now].step(dt, base, { much, lies: 0, slides: 0, since: 0, speed, back });
      out.share = base.share;
      return out;
    },
    /** After he has been posed: the cane between his hand and the ground. */
    leans: (me: Figure, tall: number, shown: boolean): void => {
      wood.visible = shown;
      if (!shown) return;
      grip.copy(PALM).applyMatrix4(me.joint(HAND, wood.matrix));
      const [x, y, z] = tipAt(goes ? walks.cane.phase(false) : -1, STRIDE);
      tip.set(x, y, z).multiplyScalar(tall).sub(grip).normalize();
      wood.position.copy(grip);
      wood.quaternion.copy(way.setFromUnitVectors(DOWN, carried.copy(CARRIED).lerp(tip, much).normalize()));
      wood.scale.setScalar(tall);
    },
  };
};
export type Aged = ReturnType<typeof aged>;
