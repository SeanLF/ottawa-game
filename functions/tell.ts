import { type Told, told } from "../src/shell/told.ts";

interface Rows {
  bind: (...values: (string | number)[]) => Rows;
  run: () => Promise<Done>;
  first: <T>() => Promise<T | null>;
}
interface Done {
  meta: { changes: number };
}
interface Asked {
  request: Request;
  env: { NOTES: { prepare: (sql: string) => Rows } };
}
/** `MOST` notes a day in all, so that nobody can fill the free database, and `EACH` from one sender, so that nobody can use up the day for everybody. The address of the sender is never kept: only a count under a hash with a salt of that day, and both go the next day. Notes are deleted after `KEPT`. */
export const MOST = 300,
  EACH = 10,
  KEPT = 365 * 86400e3,
  LONG = 12_000,
  DAY = 86400e3;
const says = (status: number, why = ""): Response =>
  new Response(why, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
const read = (body: string): Told | null => {
  try {
    return told.safeParse(JSON.parse(body)).data ?? null;
  } catch {
    return null;
  }
};
/** The network of a sender: an address of the old kind whole, and of the new kind only its first half, because one home has all of the second half to itself. */
export const netOf = (ip: string): string => {
  if (!ip.includes(":")) return ip;
  if (ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1);
  const [head, tail] = ip.toLowerCase().split("::"),
    front = head.split(":").filter(Boolean),
    back = (tail ?? "").split(":").filter(Boolean);
  return [
    ...front,
    ...Array.from({ length: tail === undefined ? 0 : 8 - front.length - back.length }, () => "0"),
    ...back,
  ]
    .slice(0, 4)
    .map((h) => h.replace(/^0+(?=.)/, ""))
    .join(":");
};
/** Whoever sent a note may delete it. Its id is the proof: a random number that only the browser it came from knows. The answer is the same when there is no such note. */
export const onRequestDelete = async ({ request, env: { NOTES } }: Asked): Promise<Response> => {
  if (request.headers.get("origin") !== new URL(request.url).origin) return says(403, "from another page");
  if (Number(request.headers.get("content-length") ?? LONG) >= 200) return says(413, "too long");
  const text = await request.text(),
    id = told.shape.id.safeParse(
      ((): unknown => {
        try {
          return (JSON.parse(text) as { id?: unknown } | null)?.id;
        } catch {
          return null;
        }
      })(),
    ).data;
  if (!id) return says(422, "not a note");
  await NOTES.prepare("delete from notes where id = ?").bind(id).run();
  return says(200);
};
export const onRequestPost = async ({ request, env: { NOTES } }: Asked): Promise<Response> => {
  if (request.headers.get("origin") !== new URL(request.url).origin) return says(403, "from another page");
  if (Number(request.headers.get("content-length") ?? LONG + 1) > LONG) return says(413, "too long");
  const body = await request.text(),
    note = body.length > LONG ? null : read(body),
    now = Date.now();
  if (!note) return says(422, "not a note");
  const day = Math.floor(now / DAY),
    full = says(429, "enough for today");
  await NOTES.prepare("delete from notes where at < ?")
    .bind(now - KEPT)
    .run();
  if (
    ((
      await NOTES.prepare("select count(*) as n from notes where at > ?")
        .bind(now - DAY)
        .first<{ n: number }>()
    )?.n ?? 0) >= MOST
  )
    return full;
  for (const table of ["days", "senders"]) await NOTES.prepare(`delete from ${table} where day < ?`).bind(day).run();
  await NOTES.prepare("insert or ignore into days (day, salt) values (?, ?)").bind(day, crypto.randomUUID()).run();
  const salt =
      (await NOTES.prepare("select salt from days where day = ?").bind(day).first<{ salt: string }>())?.salt ?? "",
    hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`${salt} ${netOf(request.headers.get("cf-connecting-ip") ?? "")}`),
    ),
    who = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (
    !(
      await NOTES.prepare(
        "insert into senders (day, who, n) values (?, ?, 1) on conflict (day, who) do update set n = n + 1 where n < ?",
      )
        .bind(day, who, EACH)
        .run()
    ).meta.changes
  )
    return full;
  const { id, text, name, place, city, month, hour, x, y, link, details } = note;
  const { meta } = await NOTES.prepare(
    "insert or ignore into notes (id, at, text, name, place, city, month, hour, x, y, link, details) select ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? where (select count(*) from notes where at > ?) < ?",
  )
    .bind(id, now, text, name, place, city, month, hour, x, y, link, details, now - DAY, MOST)
    .run();
  if (!meta.changes && !(await NOTES.prepare("select id from notes where id = ?").bind(id).first())) return full;
  return says(201);
};
