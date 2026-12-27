import { DurableObject } from "cloudflare:workers";
import { Away, FEED, type Kept, planes } from "../src/server/planes.ts";
import { placed } from "../src/server/place.ts";
import { weather } from "../src/server/weather.ts";
import type { Live } from "../src/core/calendar";
import { DAY, KEPT } from "../functions/tell.ts";
import { assets, buildOf } from "../src/page/news.ts";
import { callAll, countOf, EACH, isNews, MOST, tellAll } from "./room.ts";
import middle from "./middle.json" with { type: "json" };

const SITE = "https://bytown.pages.dev/",
  LOOKS = 5000,
  SOON = 2000,
  WEATHER = 600e3,
  AGAIN = 60e3;
const ask = async (url: string, key?: string): Promise<unknown> => {
  const r = await fetch(url, {
    headers: { "user-agent": "map-sketch/1.0", ...(key && { "x-api-key": key }) },
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Away(r.status, Number(r.headers.get("retry-after")) || 0);
  return r.json();
};
/** One room for everybody: it counts the open pages, and asks for the planes and the weather once for all of them. It sleeps while nobody comes or goes, and keeps nothing about anybody. */
export class Room extends DurableObject {
  /** Without a key of its own the server shares the 500 questions a day of its address with all of Cloudflare, and gets none: `npx wrangler secret put ADSB_KEY` in live/. */
  key = (this.env as { ADSB_KEY?: string }).ADSB_KEY;
  sky = planes(
    () => ask(FEED, this.key),
    placed(middle),
    undefined,
    this.ctx.storage.kv.get<Kept>("aloft"),
    (kept) => {
      this.ctx.storage.kv.put("aloft", kept);
    },
  );
  looked = 0;
  going: Promise<void> | null = null;
  constructor(ctx: DurableObject["ctx"], env: unknown) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("?", "!"));
  }
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/planes") return Response.json(await this.sky(), { headers: { "cache-control": "no-store" } });
    if (pathname === "/weather")
      return Response.json(await this.weather(), { headers: { "cache-control": "public, max-age=300" } });
    if (pathname === "/released")
      return Response.json({ build: await this.released() }, { headers: { "cache-control": "no-store" } });
    const who = await this.scrambled(request.headers.get("net") ?? "");
    if (countOf(this.ctx.getWebSockets()) >= MOST || countOf(this.ctx.getWebSockets(who)) >= EACH)
      return new Response("full", { status: 503 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [who]);
    pair[1].send(String(countOf(this.ctx.getWebSockets())));
    await this.soon();
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }
  /** Looks which version is out, at most every few seconds, and calls out a new one to every open page. */
  async released(): Promise<string | null> {
    const { kv } = this.ctx.storage,
      had = kv.get<string>("build");
    if (Date.now() - this.looked < LOOKS) return had ?? null;
    this.looked = Date.now();
    const r = await fetch(SITE, { cache: "no-store", signal: AbortSignal.timeout(8000) }),
      build = r.ok ? buildOf(assets(await r.text())) : "dev";
    if (!isNews(build, had)) return had ?? null;
    kv.put("build", build);
    callAll(this.ctx.getWebSockets());
    return build;
  }
  async weather(): Promise<Live | null> {
    const { kv } = this.ctx.storage,
      had = kv.get<{ until: number; live: Live | null }>("weather");
    if (had && Date.now() < had.until) return had.live;
    this.going ??= weather((url) => ask(url))
      .then(
        (live) => {
          kv.put("weather", { until: Date.now() + WEATHER, live });
        },
        (e: unknown) => {
          console.log("no weather", String(e).slice(0, 160));
          kv.put("weather", { until: Date.now() + AGAIN, live: null });
        },
      )
      .finally(() => {
        this.going = null;
      });
    await this.going;
    return kv.get<{ live: Live | null }>("weather")?.live ?? null;
  }
  /** A network under a salt that is new every day. It stands beside the line while that is open, and nowhere after. */
  async scrambled(net: string): Promise<string> {
    const day = Math.floor(Date.now() / DAY),
      had = this.ctx.storage.kv.get<{ day: number; salt: string }>("salt"),
      { salt } = had?.day === day ? had : { salt: crypto.randomUUID() };
    if (had?.salt !== salt) this.ctx.storage.kv.put("salt", { day, salt });
    return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt} ${net}`)))]
      .slice(0, 12)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  /** Everybody hears of it together, however many come at once. */
  async soon(): Promise<void> {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + SOON);
  }
  alarm(): void {
    tellAll(this.ctx.getWebSockets());
  }
  webSocketMessage(): void {
    /* The pages say nothing. */
  }
  async webSocketClose(): Promise<void> {
    await this.soon();
  }
  async webSocketError(): Promise<void> {
    await this.soon();
  }
}
interface Env {
  NOTES: { prepare: (sql: string) => { bind: (n: number) => { run: () => Promise<unknown> } } };
}
export default {
  fetch: (): Response => new Response("nothing here", { status: 404 }),
  /** Once a day what is too old goes, also when nobody writes. */
  scheduled: async (_: unknown, { NOTES }: Env): Promise<void> => {
    const now = Date.now(),
      day = Math.floor(now / DAY);
    await NOTES.prepare("delete from notes where at < ?")
      .bind(now - KEPT)
      .run();
    for (const table of ["days", "senders"]) await NOTES.prepare(`delete from ${table} where day < ?`).bind(day).run();
  },
};
