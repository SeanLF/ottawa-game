import type { MapSize } from "../contracts/view.ts";

export const lighter = <T extends { pixelRatio: number }>(phone: boolean, most: T, screen: number): Partial<T> =>
  phone ? { ...most, pixelRatio: Math.min(most.pixelRatio, screen) } : {};
export const hides = (phone: boolean, map: MapSize, paged = false): boolean => phone && map === "large" && !paged;
