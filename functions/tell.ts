import { type Told, told } from "../src/shell/told.ts";

interface Rows { bind: (...values: (string | number)[]) => Rows; run: () => Promise<unknown>; first: <T>() => Promise<T | null> }
interface Asked { request: Request; env: { NOTES: { prepare: (sql: string) => Rows } } }
/** `MOST` notes a day in all, so that nobody can fill the free database. Nothing is kept about the sender: no address, no browser, only what the note shows. After `KEPT` it is deleted. */
export const MOST = 300, KEPT = 365 * 86400e3, LONG = 12_000, DAY = 86400e3;
const says = (status: number, why = ""): Response => new Response(why, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
const read = (body: string): Told | null => { try { return told.safeParse(JSON.parse(body)).data ?? null; } catch { return null; } };
export const onRequestPost = async ({ request, env: { NOTES } }: Asked): Promise<Response> => {
  if (request.headers.get("origin") !== new URL(request.url).origin) return says(403, "from another page");
  if (Number(request.headers.get("content-length") ?? LONG + 1) > LONG) return says(413, "too long");
  const body = await request.text(), note = body.length > LONG ? null : read(body), now = Date.now();
  if (!note) return says(422, "not a note");
  await NOTES.prepare("delete from notes where at < ?").bind(now - KEPT).run();
  if (((await NOTES.prepare("select count(*) as n from notes where at > ?").bind(now - DAY).first<{ n: number }>())?.n ?? 0) >= MOST) return says(429, "enough for today");
  const { id, text, name, place, city, month, hour, x, y, link, details } = note;
  await NOTES.prepare("insert or ignore into notes (id, at, text, name, place, city, month, hour, x, y, link, details) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, now, text, name, place, city, month, hour, x, y, link, details).run();
  return says(201);
};
