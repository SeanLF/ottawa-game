/** Radio of the city, passed on. The page is isolated and may not play a stranger's stream, and the stations see a request of this Mac and not the address he plays at. Only the stations of the list, so nobody can fetch anything else through here. */
import type { ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import list from "../sound/live.json" with { type: "json" };

const WAIT = 8000,
  MOST = 4;
export const onair = (stations: readonly { id: string; from: string }[] = list.stations, wait = WAIT) => {
  const known = new Map(stations.map(({ id, from }) => [id, from]));
  let open = 0;
  return async (id: string, to: ServerResponse): Promise<void> => {
    const at = known.get(id),
      gone = new AbortController(),
      refuse = (code: number): void => {
        if (!to.headersSent) to.writeHead(code, { "cache-control": "no-store" });
        to.end();
      };
    if (!at) {
      refuse(404);
      return;
    }
    if (open >= MOST) {
      refuse(503);
      return;
    }
    open += 1;
    const late = setTimeout(() => gone.abort(), wait);
    to.on("close", () => gone.abort());
    try {
      /** Safari asks for the first two bytes to learn whether it can jump about. On the air nobody can: it gets the whole stream and plays it. */
      const r = await fetch(at, { headers: { "user-agent": "map-sketch/1.0" }, signal: gone.signal }),
        kind = r.headers.get("content-type") ?? "";
      clearTimeout(late);
      if (!r.ok || !r.body || !kind.startsWith("audio/")) {
        gone.abort();
        refuse(502);
        return;
      }
      to.writeHead(200, {
        "content-type": kind.replace("audio/aacp", "audio/aac"),
        "cache-control": "no-store",
        "accept-ranges": "none",
      });
      await pipeline(Readable.fromWeb(r.body as Parameters<typeof Readable.fromWeb>[0]), to);
    } catch (e) {
      if (!to.destroyed) {
        console.log("radio", id, String(e).slice(0, 120));
        refuse(504);
      }
    } finally {
      clearTimeout(late);
      open -= 1;
    }
  };
};
