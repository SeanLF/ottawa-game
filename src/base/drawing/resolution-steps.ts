export { draws } from "./screen-size-limits.ts";

const STEP = 0.25,
  LOW = 1,
  REST = 8,
  WAIT = 45;
export interface Sharp {
  now: number;
  good: number;
  barred: number;
  tries: number;
}
const PICTURE = { least: 6e5, most: 2.2e6, small: 4.5e5, phone: 1 };
export const held = (wide: number, high: number, screen: number): { low: number; most: number } => {
  if (wide * high <= PICTURE.small) return { most: PICTURE.phone, low: PICTURE.phone };
  const at = (pixels: number): number => Math.floor(Math.sqrt(pixels / (wide * high)) / STEP) * STEP,
    most = Math.max(LOW, Math.min(screen, 2, at(PICTURE.most)));
  return { most, low: Math.min(most, Math.max(LOW, at(PICTURE.least))) };
};
const DESK = { floor: 1.25, pixels: 4.6e6 };
export const desk = (wide: number, high: number, screen: number): { low: number; most: number } => {
  const most = Math.min(screen, 2),
    room = Math.floor(Math.sqrt(DESK.pixels / (wide * high)) / STEP) * STEP;
  return { most, low: Math.min(most, Math.max(LOW, Math.min(DESK.floor, room))) };
};
export const initial = (
  wide: number,
  high: number,
  screen: number,
  phone: boolean,
  fell: boolean,
): { low: number; most: number } => {
  if (!phone) return desk(wide, high, screen);
  const picture = held(wide, high, screen);
  return fell ? { most: picture.low, low: picture.low } : picture;
};
export const begin = (most: number, low = LOW): Sharp => ({
  now: Math.min(low, most),
  good: 0,
  barred: Number.POSITIVE_INFINITY,
  tries: 0,
});
export const judge = (s: Sharp, fps: number, seconds: number, most: number, low = LOW): Sharp => {
  if (fps < 50 && s.now > low) return { now: Math.max(low, s.now - STEP), good: 0, barred: s.now, tries: s.tries + 1 };
  if (fps < 57) return { ...s, good: 0 };
  const good = s.good + seconds,
    next = Math.min(most, s.now + STEP),
    rest = next >= s.barred ? WAIT * Math.min(4, s.tries) : REST;
  return next > s.now && good > rest ? { ...s, now: next, good: 0 } : { ...s, good };
};
