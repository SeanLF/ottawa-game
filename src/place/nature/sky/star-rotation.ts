import type { Rgb } from "./sun-light.ts";

const PLACE = { up: (45.4207 * Math.PI) / 180, east: -75.6967 },
  NOON = Date.UTC(2000, 0, 1, 12),
  DAY = 86_400_000;
export const starTurn = (when: Date): Rgb => {
  const days = (when.getTime() - NOON) / DAY,
    angle = (((280.46061837 + 360.98564736629 * days + PLACE.east) % 360) * Math.PI) / 180;
  return [Math.cos(angle), Math.sin(angle), 0];
};
export const onSphere = (right: number, high: number): Rgb => {
  const a = (right * Math.PI) / 180,
    d = (high * Math.PI) / 180;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
};
export const rowsOf = ([c, s]: Rgb): [east: Rgb, up: Rgb, south: Rgb] => {
  const cos = Math.cos(PLACE.up),
    sin = Math.sin(PLACE.up);
  return [
    [-s, c, 0],
    [cos * c, cos * s, sin],
    [sin * c, sin * s, -cos],
  ];
};
interface Glow {
  far: number;
  old: number;
  neon: number;
  moon: number;
}
interface Faintest {
  centre: number;
  country: number;
  over: number;
  old: number;
  neon: number;
  moon: number;
}
export const faintest = (to: Faintest, { far, old, neon, moon }: Glow): number => {
  const city = to.centre + (to.country - to.centre) * Math.min(1, far / to.over),
    dark = city + (to.old - city) * old;
  return dark + (to.neon - dark) * neon - to.moon * moon;
};
