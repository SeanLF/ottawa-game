import rows from "./months.json" with { type: "json" };
import weathers from "./weathers.json" with { type: "json" };

const seasons = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof seasons)[number];
interface Air {
  snowing: number;
  rain: number;
  cloud: number;
  mist: number;
  ice?: number;
  storm?: number;
}
export interface Climate extends Air {
  ice: number;
  storm: number;
  name: string;
  season: Season;
  snow: number;
  autumn: number;
  spring: number;
  bare: number;
  lawn: number;
  beds: number;
  boxes: number;
  vines: number;
}
export interface Live extends Air {
  depth: number;
  says: string | null;
  degrees: number | null;
}
const DEEP = 12,
  FREEZES = 0.5,
  GLAZES = 2.5;
export const months = (rows as Omit<Climate, "ice" | "storm">[]).map((m): Climate => ({ ...m, ice: 0, storm: 0 }));
export const skiesOn: Readonly<Record<string, Partial<Climate>>> = Object.fromEntries(
  weathers.map(({ id, air }) => [id, air]),
);
const glazed = ({ rain, degrees }: Live): number =>
  degrees !== null && degrees <= FREEZES ? Math.min(1, rain * GLAZES) : 0;
export const monthOf: Record<Season, number> = { spring: 5, summer: 7, autumn: 10, winter: 1 };
export const climate = (month: number, live: Live | null = null): Climate => {
  const usual = months[Math.max(0, Math.min(11, Math.round(month) - 1))];
  if (!live) return usual;
  return {
    ...usual,
    snow: Math.min(1, live.depth / DEEP),
    snowing: live.snowing,
    rain: live.rain,
    cloud: live.cloud,
    mist: live.mist,
    ice: glazed(live),
    storm: Number(/thunder/i.test(live.says ?? "")),
  };
};
const parts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  month: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});
export const ottawaNow = (at: Date): { month: number; hour: number } => {
  const get = Object.fromEntries(parts.formatToParts(at).map((p) => [p.type, Number(p.value)]));
  return { month: get.month, hour: get.hour + get.minute / 60 };
};
