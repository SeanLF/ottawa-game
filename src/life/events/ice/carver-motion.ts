import { smooth } from "../../../base/core/easing.ts";
export const CARVER = { lesson: "carver-1", does: "carves", frames: 48, fps: 14 } as const;
export const swung = (share: number): number => {
  const u = (share - Math.floor(share)) * 4,
    t = u - Math.floor(u);
  return u >= 3 ? 0.35 * Math.sin(t * Math.PI) : t < 0.62 ? smooth(t / 0.62) : 1 - smooth((t - 0.62) / 0.38) ** 2;
};
