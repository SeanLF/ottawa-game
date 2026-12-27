/** He lets the stick go for a moment and pushes it forward again: the horse gallops until he lets go for longer. */
export interface Whip {
  on: boolean;
  pushed: boolean;
  gap: number;
}
export const idle: Whip = { on: false, pushed: false, gap: Infinity };
const PUSH = 0.6,
  TWICE = 0.35;
export const whipped = ({ on, pushed, gap }: Whip, ahead: number, dt: number): Whip => {
  const pushes = ahead > PUSH,
    apart = pushes ? gap : pushed ? dt : gap + dt;
  if (pushes) return { on: on || (!pushed && apart < TWICE), pushed: true, gap: Infinity };
  return { on: on && apart < TWICE, pushed: false, gap: apart };
};
