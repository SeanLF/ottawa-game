import { MathUtils } from "three";
import { LOOKS, shows, type Version, versionOf } from "../../../base/city-styles/city.ts";
import { uGarden, uIce, uNight, uOld, uSeason, uSky, uWet } from "../../../base/core/shared-uniforms.ts";
import { world } from "../../../base/core/world-settings.ts";
import { edition } from "../../../interface/app/tuning-tables.ts";
import { uNeon, uNeonFull } from "../../buildings/cyberpunk/neon-uniforms.ts";
import { dressed, tinted } from "../../buildings/cyberpunk/rules.ts";
import { graded } from "./colour-grade.ts";
import { skies } from "./live-sky.ts";
import { type Light, light, veil } from "./sun-light.ts";

const cyber = LOOKS.neon,
  QUICK = 2.6,
  MIRROR = 300,
  THIN = 0.55;
export interface Weather {
  snow: number;
  autumn: number;
  spring: number;
  bare: number;
  lawn: number;
  beds: number;
  boxes: number;
  vines: number;
  snowing: number;
  rain: number;
  cloud: number;
  mist: number;
  ice: number;
  storm: number;
}
const NAMES = [
  "snow",
  "autumn",
  "spring",
  "bare",
  "lawn",
  "beds",
  "boxes",
  "vines",
  "snowing",
  "rain",
  "cloud",
  "mist",
  "ice",
  "storm",
] as const;
interface Sky {
  apply: (l: Light, milky: number, cloud: number) => void;
  reflect: () => void;
}
type Loose = Record<string, number | number[]>;
const worn = (l: Light, { times }: Version): Light => (times ? tinted(l, times.day, times.night) : l),
  COAL = LOOKS.old.coal ?? 0;
export const daylight = ({ apply, reflect }: Sky, still: boolean) => {
  const aimed = () => {
    const { month, hour, style, now } = world.get(),
      air = skies(),
      own = versionOf(style),
      plain = light(month, hour, air.snow, now ? new Date() : null);
    return {
      air,
      own,
      style,
      sun: graded(own ? worn(dressed(plain, own.light, own.day), own) : plain),
      key: `${style} ${edition.now} ${month} ${hour} ${NAMES.map((n) => air[n]).join(" ")}`,
    };
  };
  let { air: goal, sun: glow, own: first, style: was } = aimed(),
    neon = Number(shows(was, "neon")),
    old = Number(shows(was, "old")),
    air: Weather = { ...goal },
    mirrored = -1e9,
    settled = false,
    lit = "",
    drawn = glow;
  return {
    air: (): Weather => air,
    light: () => drawn,
    shift: (dt: number, now: number): void => {
      const { air: next, sun: aim, own, style, key } = aimed(),
        k = still ? 1 : 1 - Math.exp(-dt * QUICK);
      if (settled && lit === key) return;
      let gap = 0;
      const ease = (a: number, b: number) => {
          gap = Math.max(gap, Math.abs(b - a));
          return MathUtils.lerp(a, b, k);
        },
        before = glow as unknown as Loose;
      goal = next;
      air = Object.fromEntries(NAMES.map((n) => [n, ease(air[n], goal[n])])) as unknown as Weather;
      glow = Object.fromEntries(
        Object.entries(aim).map(([n, v]) => {
          const from = before[n];
          return [
            n,
            Array.isArray(v) && Array.isArray(from)
              ? v.map((q: number, i: number) => ease(from[i], q))
              : ease(from as number, v as number),
          ];
        }),
      ) as unknown as Light;
      const l = Math.hypot(...glow.way) || 1;
      glow.way = glow.way.map((v) => v / l) as Light["way"];
      Object.assign(uSeason.value, { x: air.snow, y: air.autumn, z: air.spring, w: air.bare });
      Object.assign(uGarden.value, { x: air.lawn, y: air.beds, z: air.boxes, w: air.vines });
      uWet.value = Math.min(1, air.rain * 2 + air.snow * (1 - air.snow) * THIN);
      uIce.value = air.ice;
      Object.assign(uSky.value, {
        x: air.rain,
        y: Math.max(air.mist, air.rain * 0.35, air.snowing * 0.2),
        z: air.cloud,
        w: air.storm,
      });
      uNight.value = glow.night;
      const full = cyber.day + (1 - cyber.day) * glow.night;
      uNeonFull.value.set(full, full * (cyber.wet ?? 0), full * (cyber.haze ?? 0), 1);
      neon = ease(neon, Number(shows(style, "neon")));
      old = ease(old, Number(shows(style, "old")));
      uOld.value.x = old;
      if (shows(style, "neon")) first = own;
      const much = neon * (first ? first.day + (1 - first.day) * glow.night : 0);
      Object.assign(uNeon.value, { x: much, y: much * (first?.wet ?? 0), z: much * (first?.haze ?? 0), w: neon });
      const milky = Math.max(air.snowing, air.mist, air.rain * 0.7, old * COAL);
      drawn = veil(glow, milky * (1 - 0.6 * neon), air.cloud * (1 - neon));
      apply(drawn, milky, air.cloud);
      settled = gap < 0.004;
      lit = key;
      if (settled || now - mirrored > MIRROR) {
        mirrored = now;
        reflect();
      }
    },
  };
};
