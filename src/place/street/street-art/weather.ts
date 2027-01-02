export interface Weather {
  washed: number;
  dry: number;
  round: number;
}
const RAIN = 40,
  WAIT = 25,
  BACK = 30;
export const begin = (): Weather => ({ washed: 0, dry: WAIT, round: 0 });
export const weathered = (w: Weather, rain: number, dt: number): Weather => {
  if (rain > 0.05) return { ...w, washed: Math.min(1, w.washed + (dt * (0.4 + rain)) / RAIN), dry: 0 };
  if (!w.washed) return w;
  const dry = w.dry + dt;
  if (dry < WAIT) return { ...w, dry };
  return w.dry < WAIT && w.washed > 0.5
    ? { washed: 1, dry, round: w.round + 1 }
    : { ...w, dry, washed: Math.max(0, w.washed - dt / BACK) };
};
