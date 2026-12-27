export interface Stroke {
  rate: number;
  quick: number;
  stop: number;
  shaky: number;
  gone: number;
}
export type Act = "stand" | "wobble" | "skate" | "glide" | "stop" | "heel";
const PUSH = 0.48;
/** Skaters push twice in a stride, left and right, and glide between. Its mean is 1, so the row still says how strong they are. */
export const shove = (beat: number): number => 0.5 + 1.571 * Math.max(0, Math.cos((beat - PUSH) * 4 * Math.PI));
/** Strides in a second at a speed. */
export const rate = (row: Stroke, speed: number): number => row.rate + row.quick * speed;
/** How unsure they stand, 0 to 1: most just before the skates stop. */
export const shaky = (row: Stroke, speed: number): number => (speed < 0.2 ? 0 : Math.max(0, 1 - speed / row.shaky));
export const act = (
  { speed, going, stop, ice }: { speed: number; going: boolean; stop: number; ice: boolean },
  row: Stroke,
): Act => {
  if (stop > 0.5) return ice ? "stop" : "heel";
  if (going) return "skate";
  return speed < 0.2 ? "stand" : speed < row.shaky ? "wobble" : "glide";
};
