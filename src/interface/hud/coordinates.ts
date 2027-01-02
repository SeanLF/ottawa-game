import { OpenLocationCode } from "open-location-code";
import { WORLD } from "../../place/nature/distance/quadtree.ts";

type Pair = [number, number];
export interface Grid {
  toLocal: (lng: number, lat: number) => Pair;
  toLngLat: (x: number, y: number) => Pair;
}
export interface Point {
  name: string;
  x: number;
  y: number;
  outside: boolean;
}
const plus = new OpenLocationCode() as unknown as typeof OpenLocationCode,
  CENTRE: Pair = [45.4215, -75.6972];
const DEGREES = /^([+-]?\d{1,2}\.\d+)°?(?:\s*,\s*|\s+)([+-]?\d{1,3}\.\d+)°?$/,
  METRES = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\s+at\s+-?\d+\s*m)?$/,
  CODE = /^([^\s,]*\+[^\s,]*)(?:[\s,]+(?:ottawa|gatineau|ontario|on|qu[eé]bec|qc|canada))*$/i;
export const pointOf = (typed: string, { toLocal }: Grid): Point | null => {
  const text = typed.trim(),
    at = (name: string, [x, y]: Pair): Point => ({
      name,
      x: Math.round(x),
      y: Math.round(y),
      outside: Math.max(Math.abs(x), Math.abs(y)) > WORLD,
    });
  const degrees = DEGREES.exec(text),
    lat = Number(degrees?.[1]),
    lng = Number(degrees?.[2]);
  if (degrees && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return at(text, toLocal(lng, lat));
  const metres = METRES.exec(text);
  if (metres) return at(text, [Number(metres[1]), Number(metres[2])]);
  const code = CODE.exec(text)?.[1].toUpperCase() ?? "",
    short = plus.isShort(code);
  if (!short && !plus.isFull(code)) return null;
  const { latitudeCenter, longitudeCenter } = plus.decode(short ? plus.recoverNearest(code, ...CENTRE) : code);
  return at(code, toLocal(longitudeCenter, latitudeCenter));
};
export const degreesOf = (x: number, y: number, { toLngLat }: Grid): string => {
  const [lng, lat] = toLngLat(x, y);
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
};
export const codeOf = (x: number, y: number, { toLngLat }: Grid): string => {
  const [lng, lat] = toLngLat(x, y);
  return plus.encode(lat, lng);
};
