import proj4 from "proj4";
import type { Frame } from "../core/frame";

const flat = proj4("+proj=utm +zone=18 +ellps=GRS80 +units=m +no_defs");
/** From longitude and latitude to metres east and north of the middle of the city. */
export const placed = ({ lng, lat }: Pick<Frame, "lng" | "lat">) => {
  const [east, north] = flat.forward([lng, lat]);
  return (at: [lng: number, lat: number]): [x: number, y: number] => {
    const [x, y] = flat.forward(at);
    return [x - east, y - north];
  };
};
export type Placed = ReturnType<typeof placed>;
export const to = (n: number, digits: number): number => Number(n.toFixed(digits));
