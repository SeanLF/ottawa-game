import rules from "../../../life/traffic/traffic.json" with { type: "json" };

export type Lamp = "red" | "amber" | "green";
export type Sign = "walk" | "hurry" | "wait";
const now = rules.lights,
  GRID = 0.5236;
const amber = (): number => Math.min(now.amber, now.clear);
const open = (way: 0 | 1): number => (way ? now.cross : now.main);
export const round = (): number => now.main + now.cross + now.clear * 2;
export const beat = { value: 0 };
export const turns = {
  get value(): number[] {
    return [now.main, now.cross, now.clear, amber()];
  },
};
const hurry = {
  get value(): number {
    return now.flash;
  },
};
const starts: number[] = [];
export const tune = (lights: [x: number, y: number, r: number, axis: number][]): void => {
  if (starts.length) return;
  lights.forEach(([x, y, , axis], k) => {
    const along = Math.abs(Math.cos(axis - GRID)) > 0.7;
    starts[k] =
      (along ? 0 : now.main + now.clear) - (now.wave ? (x * Math.cos(GRID) + y * Math.sin(GRID)) / now.wave : 0);
  });
};
export const shift = (crossing: number): number => starts[crossing] ?? 0;
export const side = (axis: number, dx: number, dy: number): 0 | 1 =>
  Math.abs(dx * Math.cos(axis) + dy * Math.sin(axis)) > 0.7 ? 0 : 1;
const into = (crossing: number, way: 0 | 1, t: number): number => {
  const all = round();
  return (((t + shift(crossing) - way * (now.main + now.clear)) % all) + all) % all;
};
export const lamp = (crossing: number, way: 0 | 1, t: number): Lamp => {
  const on = into(crossing, way, t);
  return on < open(way) ? "green" : on < open(way) + amber() ? "amber" : "red";
};
export const sign = (crossing: number, way: 0 | 1, t: number): Sign => {
  const on = into(crossing, way, t);
  return on < open(way) - now.flash ? "walk" : on < open(way) ? "hurry" : "wait";
};
export const clocks = { uBeat: beat, uTurns: turns, uHurry: hurry };
