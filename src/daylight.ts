import { type Light, light, veil } from "./light";
import { uGarden, uNight, uSeason, uWet } from "./season";
import { edition } from "./shell/tables";
import { skies } from "./skies";
import { world } from "./world";

const QUICK = 2.6, MIRROR = 300, THIN = 0.55;
export interface Weather { snow: number; autumn: number; spring: number; bare: number; lawn: number; beds: number; boxes: number; vines: number; snowing: number; rain: number; cloud: number; mist: number }
const NAMES = ["snow", "autumn", "spring", "bare", "lawn", "beds", "boxes", "vines", "snowing", "rain", "cloud", "mist"] as const;
interface Sky { apply: (l: Light, milky: number, cloud: number) => void; reflect: () => void }
type Loose = Record<string, number | number[]>;
export const daylight = ({ apply, reflect }: Sky, still: boolean) => {
  const aimed = () => { const { month, hour } = world.get(), air = skies(); return { air, sun: light(month, hour, air.snow), key: `${edition.now} ${month} ${hour} ${NAMES.map((n) => air[n]).join(" ")}` }; };
  let { air: goal, sun: glow } = aimed(), air: Weather = { ...goal }, mirrored = -1e9, settled = false, lit = "", drawn = glow;
  return {
    air: (): Weather => air,
    light: () => drawn,
    shift: (dt: number, now: number): void => {
      const { air: next, sun: aim, key } = aimed(), k = still ? 1 : 1 - Math.exp(-dt * QUICK);
      if (settled && lit === key) return;
      let gap = 0;
      const ease = (a: number, b: number) => { gap = Math.max(gap, Math.abs(b - a)); return a + (b - a) * k; }, old = glow as unknown as Loose;
      goal = next;
      air = Object.fromEntries(NAMES.map((n) => [n, ease(air[n], goal[n])])) as unknown as Weather;
      glow = Object.fromEntries(Object.entries(aim).map(([n, v]) => { const was = old[n]; return [n, Array.isArray(v) && Array.isArray(was) ? v.map((q: number, i: number) => ease(was[i], q)) : ease(was as number, v as number)]; })) as unknown as Light;
      const l = Math.hypot(...glow.way) || 1;
      glow.way = glow.way.map((v) => v / l) as Light["way"];
      Object.assign(uSeason.value, { x: air.snow, y: air.autumn, z: air.spring, w: air.bare });
      Object.assign(uGarden.value, { x: air.lawn, y: air.beds, z: air.boxes, w: air.vines });
      uWet.value = Math.min(1, air.rain * 2 + air.snow * (1 - air.snow) * THIN);
      uNight.value = glow.night;
      const milky = Math.max(air.snowing, air.mist, air.rain * 0.7);
      drawn = veil(glow, milky, air.cloud);
      apply(drawn, milky, air.cloud);
      settled = gap < 0.004;
      lit = key;
      if (settled || now - mirrored > MIRROR) { mirrored = now; reflect(); }
    },
  };
};
