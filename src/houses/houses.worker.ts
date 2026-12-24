import { type Ask, house } from "./house";
import { buffers, pack, type Packed } from "./pack";

export interface Order { id: number; asks: (Ask & { home: [number, number, number] })[] }
export interface Made { id: number; rings: { solid: Packed; glass: Packed }[] }
self.addEventListener("message", ({ data: { id, asks } }: MessageEvent<Order>) => {
  const rings = asks.map(({ home, ...ask }) => pack(house(ask), home));
  postMessage({ id, rings } satisfies Made, { transfer: rings.flatMap((r) => [...buffers(r.solid), ...buffers(r.glass)]) });
});
