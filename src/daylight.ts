import { AIM, uNight, uSeason } from "./season";
import { type Light, light } from "./light";
import { world } from "./world";

const QUICK = 2.6, MIRROR = 300;
interface Sky { apply: (l: Light, milky: number) => void; reflect: () => void }
export const daylight = ({ apply, reflect }: Sky, still: boolean) => {
  const first = world.get();
  let glow = light(first.season, first.hour), melt: number[] = [...AIM[first.season]], mirrored = -1e9, settled = false, lit = "";
  return {
    melt: () => melt,
    light: () => glow,
    shift: (dt: number, now: number): void => {
      const { season, hour } = world.get(), aim = light(season, hour), k = still ? 1 : 1 - Math.exp(-dt * QUICK), to = AIM[season];
      if (settled && lit === `${season} ${hour}`) return;
      let gap = 0;
      const ease = (a: number, b: number) => { gap = Math.max(gap, Math.abs(b - a)); return a + (b - a) * k; }, old = glow as unknown as Record<string, number | number[]>;
      melt = melt.map((v, i) => ease(v, to[i]));
      glow = Object.fromEntries(Object.entries(aim).map(([n, v]) => { const was = old[n]; return [n, Array.isArray(v) && Array.isArray(was) ? v.map((q: number, i: number) => ease(was[i], q)) : ease(was as number, v as number)]; })) as unknown as Light;
      const l = Math.hypot(...glow.way) || 1;
      glow.way = glow.way.map((v) => v / l) as Light["way"];
      [uSeason.value.x, uSeason.value.y, uSeason.value.z, uSeason.value.w] = melt;
      uNight.value = glow.night;
      apply(glow, melt[0] * 0.8);
      settled = gap < 0.004;
      lit = `${season} ${hour}`;
      if (settled || now - mirrored > MIRROR) { mirrored = now; reflect(); }
    },
  };
};
