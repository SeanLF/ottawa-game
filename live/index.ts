import { DurableObject } from "cloudflare:workers";
import { Away, FEED, type Kept, planes } from "../src/server/planes.ts";
import { placed } from "../src/server/place.ts";
import { DAY, KEPT } from "../functions/tell.ts";
import { countOf, EACH, MOST, tellAll } from "./room.ts";
import middle from "./middle.json" with { type: "json" };

const SOON = 2000;
const ask = async (): Promise<unknown> => {
  const r = await fetch(FEED, { headers: { "user-agent": "map-sketch/1.0" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Away(r.status, Number(r.headers.get("retry-after")) || 0);
  return r.json();
};
/** One room for everybody: it counts the open pages and asks for the planes once for all of them. It sleeps while nobody comes or goes, and keeps nothing about anybody. */
export class Room extends DurableObject {
  sky = planes(ask, placed(middle), undefined, this.ctx.storage.kv.get<Kept>("planes"), (kept) => { this.ctx.storage.kv.put("planes", kept); });
  constructor(ctx: DurableObject["ctx"], env: unknown) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("?", "!")); }
  async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === "/planes") return Response.json(await this.sky(), { headers: { "cache-control": "no-store" } });
    const who = await this.scrambled(request.headers.get("net") ?? "");
    if (countOf(this.ctx.getWebSockets()) >= MOST || countOf(this.ctx.getWebSockets(who)) >= EACH) return new Response("full", { status: 503 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [who]);
    pair[1].send(String(countOf(this.ctx.getWebSockets())));
    await this.soon();
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }
  /** A network under a salt that is new every day. It stands beside the line while that is open, and nowhere after. */
  async scrambled(net: string): Promise<string> {
    const day = Math.floor(Date.now() / DAY), had = this.ctx.storage.kv.get<{ day: number; salt: string }>("salt"), { salt } = had?.day === day ? had : { salt: crypto.randomUUID() };
    if (had?.salt !== salt) this.ctx.storage.kv.put("salt", { day, salt });
    return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt} ${net}`)))].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  /** Everybody hears of it together, however many come at once. */
  async soon(): Promise<void> { if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + SOON); }
  alarm(): void { tellAll(this.ctx.getWebSockets()); }
  webSocketMessage(): void { /* The pages say nothing. */ }
  async webSocketClose(): Promise<void> { await this.soon(); }
  async webSocketError(): Promise<void> { await this.soon(); }
}
interface Env { NOTES: { prepare: (sql: string) => { bind: (n: number) => { run: () => Promise<unknown> } } } }
export default {
  fetch: (): Response => new Response("nothing here", { status: 404 }),
  /** Once a day what is too old goes, also when nobody writes. */
  scheduled: async (_: unknown, { NOTES }: Env): Promise<void> => {
    const now = Date.now(), day = Math.floor(now / DAY);
    await NOTES.prepare("delete from notes where at < ?").bind(now - KEPT).run();
    for (const table of ["days", "senders"]) await NOTES.prepare(`delete from ${table} where day < ?`).bind(day).run();
  },
};
