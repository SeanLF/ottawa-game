export interface Buoy {
  up: number;
  down: number;
  heats: number;
  wind: number;
}
const SOFT = 0.5,
  EASES = 0.45,
  CALM = 2,
  FULL = 35,
  HEADS = 0.6,
  TURNS = (Math.PI * 2) / 200,
  WANDERS = 0.5,
  SLOWLY = 0.012;
export const warmed = ({ up, down, heats }: Buoy, now: number, asks: number, over: number, dt: number): number =>
  Math.max(
    -SOFT - Math.max(0, over) * EASES,
    now + (asks * (asks > 0 ? up : down) - now) * (1 - Math.exp(-heats * dt)),
  );
export const windAt = ({ wind }: Buoy, over: number, t: number): [number, number] => {
  const k = Math.min(1, Math.max(0, (over - CALM) / (FULL - CALM))),
    speed = wind * k * k * (3 - 2 * k),
    way = HEADS + over * TURNS + WANDERS * Math.sin(t * SLOWLY);
  return [Math.cos(way) * speed, Math.sin(way) * speed];
};
