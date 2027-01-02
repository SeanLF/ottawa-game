import { toLngLat } from "../../base/core/map-frame.ts";
import { bearing } from "./bearing.ts";

const AHEAD = 20;
export const streetView = (x: number, y: number, look: number): string => {
  const here = toLngLat(x, y),
    url = new URL("https://www.google.com/maps/@");
  url.search = new URLSearchParams({
    api: "1",
    map_action: "pano",
    viewpoint: `${here[1].toFixed(6)},${here[0].toFixed(6)}`,
    heading: String(bearing(here, toLngLat(x + Math.cos(look) * AHEAD, y + Math.sin(look) * AHEAD))),
  }).toString();
  return url.href;
};
