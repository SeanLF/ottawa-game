export interface Moment {
  x: number;
  y: number;
  hour: number;
  month: number;
}
export interface Change {
  far: boolean;
  jumped: boolean;
  turned: boolean;
  now: Moment;
}
const FAR = 40,
  TURN_LOW = 0.5,
  TURN_HIGH = 23.5,
  JUMP_LOW = 0.1,
  JUMP_HIGH = 23.9;
export const timeJump = (was: Moment, now: Moment): Change => {
  const far = Math.hypot(now.x - was.x, now.y - was.y) > FAR,
    late = Math.abs(now.hour - was.hour),
    turned = (late > TURN_LOW && late < TURN_HIGH) || now.month !== was.month;
  return {
    far,
    jumped: far || (late > JUMP_LOW && late < JUMP_HIGH),
    turned,
    now: { x: now.x, y: now.y, hour: now.hour, month: now.month },
  };
};
