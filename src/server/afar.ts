import type { IncomingHttpHeaders } from "node:http";
import { networkInterfaces } from "node:os";

const here = (): Set<string> =>
  new Set(Object.values(networkInterfaces()).flatMap((all) => (all ?? []).map((a) => a.address)));
export const afar = ({ "x-forwarded-for": by }: IncomingHttpHeaders, own = here()): boolean => {
  const from = [by].flat().join().split(",")[0].trim();
  return from !== "" && !own.has(from);
};
