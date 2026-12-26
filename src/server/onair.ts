/** Radio of the city, passed on. The page is isolated and may not play a stranger's stream, and the stations see a request of this Mac and not the address he plays at. Only the stations of the list, so nobody can fetch anything else through here. */
import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import list from "../sound/live.json" with { type: "json" };

const WAIT = 8000, MOST = 4, TELLS = ["accept-ranges", "content-range", "content-length"];
export const onair = (stations: readonly { id: string; from: string }[] = list.stations, wait = WAIT) => {
  const known = new Map(stations.map(({ id, from }) => [id, from]));
  let open = 0;
  return async (id: string, from: IncomingMessage, to: ServerResponse): Promise<void> => {
    const at = known.get(id), gone = new AbortController(), refuse = (code: number): void => { if (!to.headersSent) to.writeHead(code, { "cache-control": "no-store" }); to.end(); };
    if (!at) { refuse(404); return; }
    if (open >= MOST) { refuse(503); return; }
    open += 1;
    const late = setTimeout(() => gone.abort(), wait);
    to.on("close", () => gone.abort());
    try {
      const { range } = from.headers, r = await fetch(at, { headers: { "user-agent": "map-sketch/1.0", ...(range && { range }) }, signal: gone.signal }), kind = r.headers.get("content-type") ?? "";
      clearTimeout(late);
      if (!r.ok || !r.body || !kind.startsWith("audio/")) { gone.abort(); refuse(502); return; }
      to.writeHead(r.status, { "content-type": kind.replace("audio/aacp", "audio/aac"), "cache-control": "no-store", ...Object.fromEntries(TELLS.flatMap((name) => { const v = r.headers.get(name); return v ? [[name, v]] : []; })) });
      await pipeline(Readable.fromWeb(r.body as Parameters<typeof Readable.fromWeb>[0]), to);
    } catch (e) { if (!to.destroyed) { console.log("radio", id, String(e).slice(0, 120)); refuse(504); } } finally { clearTimeout(late); open -= 1; }
  };
};
