import { z } from "zod";
import type { Live } from "../base/core/calendar.ts";
import clouds from "./clouds.json" with { type: "json" };

const BASE = "https://api.weather.gc.ca/collections/",
  STATION = "6105978",
  CITY = "on-118",
  HOUR = 3600e3,
  LATE = 6 * HOUR;
export const read = (says: string | null): Pick<Live, "snowing" | "rain" | "mist" | "cloud"> => {
  const t = (says ?? "").toLowerCase(),
    hard = t.includes("light") ? 0.35 : t.includes("heavy") ? 1 : 0.65;
  const snowing = /snow|flurr|ice pellets/.test(t) ? hard : 0,
    rain = /rain|shower|thunder/.test(t) && !t.includes("snow shower") ? hard : t.includes("drizzle") ? 0.25 : 0,
    mist = t.includes("fog") ? 1 : /mist|haze|smoke/.test(t) ? 0.5 : 0;
  return {
    snowing,
    rain,
    mist,
    cloud: snowing || rain || mist ? 1 : (clouds.find(({ word }) => t.includes(word))?.cover ?? 0.4),
  };
};
const said = <T extends z.ZodType>(value: T) => z.object({ value: z.object({ en: value }) }).nullish();
const now = z.object({
  properties: z.object({
    currentConditions: z.object({
      condition: z.object({ en: z.string() }).nullish(),
      temperature: said(z.number()),
      wind: z.object({ speed: said(z.unknown()), bearing: said(z.unknown()) }).nullish(),
      timestamp: z.object({ en: z.string() }).nullish(),
    }),
  }),
});
const gauge = z.object({
    features: z.array(
      z.object({ properties: z.object({ "date_tm-value": z.string(), snw_dpth: z.coerce.number().nullish() }) }),
    ),
  }),
  daily = z.object({
    features: z.array(z.object({ properties: z.object({ SNOW_ON_GROUND: z.coerce.number().nullish() }) })),
  });
type Get = (url: string) => Promise<unknown>;
const lying = async (get: Get, at: number): Promise<{ depth: number; by: string }> => {
  const near = await get(
    `${BASE}swob-realtime/items?f=json&limit=1&clim_id-value=${STATION}&sortby=-date_tm-value`,
  ).then(
    (a) => gauge.parse(a).features[0]?.properties,
    () => undefined,
  );
  if (near?.snw_dpth != null && at - Date.parse(near["date_tm-value"]) < LATE)
    return { depth: Math.max(0, near.snw_dpth), by: "gauge" };
  const day = (back: number) =>
    new Date(at - back * 24 * HOUR).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const { features } = daily.parse(
    await get(
      `${BASE}climate-daily/items?f=json&limit=8&CLIMATE_IDENTIFIER=${STATION}&datetime=${day(9)}/${day(0)}&sortby=-LOCAL_DATE&properties=LOCAL_DATE,SNOW_ON_GROUND&skipGeometry=true`,
    ),
  );
  return {
    depth: features.find((f) => f.properties.SNOW_ON_GROUND != null)?.properties.SNOW_ON_GROUND ?? 0,
    by: "daily",
  };
};
export const weather = async (get: Get, at = Date.now()): Promise<Live> => {
  const { condition, temperature, wind, timestamp } = now.parse(
      await get(`${BASE}citypageweather-realtime/items/${CITY}?f=json&lang=en`),
    ).properties.currentConditions,
    says = condition?.en ?? null;
  return {
    ...read(says),
    says,
    degrees: temperature?.value.en ?? null,
    wind: wind?.speed?.value.en ?? null,
    from: wind?.bearing?.value.en ?? null,
    ...(await lying(get, at)),
    at: timestamp?.en ?? null,
  } as Live;
};
