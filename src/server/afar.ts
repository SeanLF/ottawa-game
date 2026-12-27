import type { IncomingHttpHeaders } from "node:http";
import { networkInterfaces } from "node:os";

const here = (): Set<string> =>
  new Set(Object.values(networkInterfaces()).flatMap((all) => (all ?? []).map((a) => a.address)));
/** Whether the page runs on another machine. Then its data is worth packing; on this one packing costs more than it saves. Tailscale says for whom it asks, and nothing else stands before this server. */
export const afar = ({ "x-forwarded-for": by }: IncomingHttpHeaders, own = here()): boolean => {
  const from = [by].flat().join().split(",")[0].trim();
  return from !== "" && !own.has(from);
};
