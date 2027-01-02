import { bent } from "./geo-projection.ts";
import { way } from "./public-paths.ts";

export interface Frame {
  lng: number;
  lat: number;
  toLngLat: [number, number, number, number];
  toLocal: [number, number, number, number];
}
const ask = async (left: number): Promise<Frame> => {
  const r = await fetch(way("/frame")).catch(() => null);
  if (r?.ok) return r.json();
  if (!left) throw new Error("no frame");
  await new Promise((done) => {
    setTimeout(done, 250);
  });
  return ask(left - 1);
};
const frame = await ask(60);
export const { toLngLat, toLocal } = bent(frame);
export const northOffset = Math.atan2(frame.toLocal[1], frame.toLocal[3]);
