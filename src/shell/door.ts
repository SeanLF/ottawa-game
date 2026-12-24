import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join, resolve } from "node:path";
import { cloakroom, MOST as BUNDLE, read } from "./hand.ts";
import { admit, type Kind, replay, type Verdict } from "./records.ts";
import { type Shelf, shelve } from "./shelf.ts";
import { usual } from "./tables.ts";

export interface About { shots: string; shelf: Shelf }
const [home = "", models = "", port = "8319"] = process.argv.slice(2);
if (!home || !models) throw new Error("usage: node --watch door.ts <folder of the log> <folder of the models> [port]");
const LOG = join(home, "log.jsonl"), SHOTS = resolve(home, "shots"), MOST = 3e6, HERE = 15000, OURS = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/, SHOT = /^\/city\/shot\/([\w-]{1,60})$/, HAND = /^\/city\/hand\/([\w-]{36})$/, hands = cloakroom(Date.now, randomUUID);
mkdirSync(SHOTS, { recursive: true });
const about = (): About => ({ shots: SHOTS, shelf: shelve(readdirSync(models, { recursive: true, encoding: "utf8" })) });
const past = existsSync(LOG) ? readFileSync(LOG, "utf8") : "";
if (past && !past.endsWith("\n")) appendFileSync(LOG, "\n");
let city = replay(past.split("\n"));
const ears = new Set<ServerResponse>(), told = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
const put = (asked: unknown): Verdict => {
  const verdict = admit(city, asked, { models: new Set(Object.keys(about().shelf)), tables: usual });
  if (!verdict.ok) return verdict;
  appendFileSync(LOG, `${JSON.stringify({ at: new Date().toISOString(), ...verdict.change })}\n`);
  city = verdict.city;
  for (const ear of ears) ear.write(told("change", verdict.change));
  return verdict;
};
const answer = (to: ServerResponse, code: number, body: unknown) => { to.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body)); };
const ours = ({ headers: { host = "", origin } }: IncomingMessage) => OURS.test(`http://${host}`) && (origin === undefined || OURS.test(origin));
const take = async (from: IncomingMessage, most = MOST): Promise<Buffer | null> => {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of from as AsyncIterable<Buffer>) { size += part.length; if (size > most) return null; parts.push(part); }
  return Buffer.concat(parts);
};
createServer(async (from, to) => {
  try {
    const { method, url = "", headers } = from, shot = SHOT.exec(url)?.[1], picture = shot && join(SHOTS, `${shot}.jpg`);
    if (!ours(from)) { answer(to, 403, { why: ["only this Mac"] }); return; }
    if (method === "GET" && url === "/city") { answer(to, 200, city); return; }
    if (method === "GET" && url === "/city/about") { answer(to, 200, about()); return; }
    if (method === "GET" && picture && existsSync(picture)) { to.writeHead(200, { "content-type": "image/jpeg" }).end(readFileSync(picture)); return; }
    if (method === "GET" && url === "/city/news") {
      to.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" }).write(`retry: 1000\n${told("city", city)}`);
      ears.add(to);
      from.on("close", () => ears.delete(to));
      return;
    }
    if (method !== "POST") { answer(to, 404, { why: ["not here"] }); return; }
    const claimed = HAND.exec(url)?.[1], coat = claimed && hands.take(claimed);
    if (coat) { to.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(coat); return; }
    if (claimed) { answer(to, 404, { why: ["not here"] }); return; }
    const body = await take(from, url === "/city/hand" ? BUNDLE : MOST);
    if (!body) { answer(to, 413, { why: ["too large"] }); return; }
    if (picture && headers["content-type"] === "image/jpeg") { writeFileSync(picture, body); answer(to, 200, {}); return; }
    if (!["/city", "/city/hand"].includes(url) || !headers["content-type"]?.startsWith("application/json")) { answer(to, 404, { why: ["not here"] }); return; }
    if (url === "/city/hand") {
      const text = body.toString("utf8"), fits = read(text) !== null;
      answer(to, fits ? 200 : 422, fits ? { id: hands.give(text) } : { why: ["not a hand-over"] });
      return;
    }
    const verdict = put(JSON.parse(body.toString("utf8")));
    answer(to, verdict.ok ? 200 : 422, verdict.ok ? verdict.change : { why: verdict.why });
  } catch (e) { answer(to, 400, { why: [e instanceof SyntaxError ? "not JSON" : String(e)] }); }
}).listen(Number(port), "127.0.0.1", () => { console.log(`door on ${port}: ${(Object.keys(city) as Kind[]).map((k) => `${Object.keys(city[k]).length} ${k}`).join(", ")}`); });
setInterval(() => { hands.sweep(); for (const ear of ears) ear.write(told("here", 0)); }, HERE);
