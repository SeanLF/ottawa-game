import type { Piece } from "./furnish";
import places from "./places.json";

const LISTS = ["shop/index", "shop/winter", "shop/court", "goods/goods"];
export const stock = async (): Promise<Piece[]> =>
  [
    ...(await Promise.all(
      LISTS.map(async (f) => (await fetch(`/models/${f}.json`, { cache: "no-cache" })).json() as Promise<Piece[]>),
    )),
    places.kit as unknown as Piece[],
  ].flat();
