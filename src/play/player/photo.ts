import { MathUtils, type Vector3Like } from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import type { Me } from "../../base/core/runtime-globals.ts";
import { lens } from "./camera-rig.ts";
import shots from "./shots.json" with { type: "json" };

type Body = Pick<Me, "x" | "y" | "look" | "tilt" | "lift">;
type Left = Body & { eye: number; face: number };

interface Ground {
  eye: number | null;
  surface: (x: number, y: number, z: number) => number;
}

const raised = (lift: number, low: number, by: number, high: number) => {
  if (by > 0 && low > 0) return { low: Math.max(0, low - by), lift: null };
  const below = by < 0 && lift < -by ? Math.min(lens.low, low - by - lift) : low;
  return { low: below, lift: Math.min(high, Math.max(0, lift + by)) };
};

const limitPosition = (left: Left, me: Body) => {
  const dx = me.x - left.x,
    dy = me.y - left.y,
    far = Math.hypot(dx, dy);
  return far > lens.far ? { x: left.x + (dx / far) * lens.far, y: left.y + (dy / far) * lens.far } : null;
};

export const photography = (me: Body, m: Pick<Motion, "face">, ground: Ground, brow: () => number) => {
  const { wide } = shots.photo,
    row = shots.finder;
  let left: Left | null = null,
    low = 0,
    zoom = wide,
    wanted = wide;
  return {
    get left(): Readonly<Left> | null {
      return left;
    },
    get low() {
      return low;
    },
    get zoom() {
      return zoom;
    },
    get lookSpeed() {
      return row.lookBase + (row.lookZoom * zoom) / row.lookWide;
    },
    begin: (p: Vector3Like, eye: number, hop: number, clear: () => void): void => {
      left = { x: me.x, y: me.y, eye, lift: me.lift + hop, face: m.face, look: me.look, tilt: me.tilt };
      clear();
      low = 0;
      me.x = p.x;
      me.y = -p.z;
      ground.eye = ground.surface(me.x, me.y, p.y);
      me.lift = Math.max(0, p.y - brow() - ground.eye);
      low = Math.min(lens.low, Math.max(0, brow() + ground.eye - p.y));
      zoom = wanted = wide;
    },
    end: (): void => {
      if (!left) return;
      ({ x: me.x, y: me.y, look: me.look, tilt: me.tilt, lift: me.lift } = left);
      ({ eye: ground.eye, face: m.face } = left);
      left = null;
      low = 0;
    },
    rise: (dt: number, up: number, high: number): void => {
      const next = raised(me.lift, low, lens.rise * up * dt, high);
      low = next.low;
      if (next.lift !== null) me.lift = next.lift;
    },
    limit: (): void => {
      const at = left ? limitPosition(left, me) : null;
      if (at) ({ x: me.x, y: me.y } = at);
    },
    pace: (hurry: boolean): number => (hurry ? lens.hurry : lens.pace) * Math.min(1, zoom / row.walkWide),
    adjust: (k: number): void => {
      wanted = MathUtils.clamp(wanted * k, lens.longest, lens.widest);
    },
    step: (dt: number): void => {
      zoom += (wanted - zoom) * (1 - Math.exp(-row.zoomEase * dt));
    },
  };
};
