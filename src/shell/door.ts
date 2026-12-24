import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import flow from "../flow.json" with { type: "json" };
import months from "../months.json" with { type: "json" };
import traffic from "../traffic.json" with { type: "json" };
import { admit, type Known, replay } from "./records.ts";

const [home = "", shelf = "", port = "8319"] = process.argv.slice(2);
if (!home || !shelf) throw new Error("usage: door.ts <folder of the log> <folder of the models> [port]");
const LOG = join(home, "log.jsonl"), SHOTS = join(home, "shots"), MOST = 3e6, OURS = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/;
mkdirSync(SHOTS, { recursive: true });
const models = () => new Set(readdirSync(shelf, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".glb")).map((f) => f.replace(/(-near|-far)?\.glb$/, "")));
let city = replay(existsSync(LOG) ? readFileSync(LOG, "utf8").split("\n") : []);
const ears = new Set<ServerResponse>();
const answer = (to: ServerResponse, code: number, body: unknown) => { to.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body)); };
const ours = (from: IncomingMessage) => OURS.test(`http://${from.headers.host ?? ""}`) && (from.headers.origin === undefined || OURS.test(from.headers.origin));
const take = async (from: IncomingMessage): Promise<Buffer | null> => {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of from as AsyncIterable<Buffer>) { size += part.length; if (size > MOST) return null; parts.push(part); }
  return Buffer.concat(parts);
};
createServer(async (from, to) => {
  try {
    if (!ours(from)) { answer(to, 403, { why: ["only this Mac"] }); return; }
    if (from.method === "GET" && from.url === "/city") { answer(to, 200, city); return; }
    if (from.method === "GET" && from.url === "/city/news") {
      to.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" }).write("retry: 1000\n\n");
      ears.add(to);
      from.on("close", () => ears.delete(to));
      return;
    }
    if (from.method !== "POST") { answer(to, 404, { why: ["not here"] }); return; }
    const body = await take(from);
    if (!body) { answer(to, 413, { why: ["too large"] }); return; }
    const shot = /^\/city\/shot\/([\w-]{1,60})$/.exec(from.url ?? "");
    if (shot && from.headers["content-type"] === "image/jpeg") { writeFileSync(join(SHOTS, `${shot[1]}.jpg`), body); answer(to, 200, {}); return; }
    if (from.url !== "/city" || !from.headers["content-type"]?.startsWith("application/json")) { answer(to, 404, { why: ["not here"] }); return; }
    const known: Known = { models: models(), tables: { traffic, flow, months } }, verdict = admit(city, JSON.parse(body.toString("utf8")), known);
    if (!verdict.ok) { answer(to, 422, { why: verdict.why }); return; }
    appendFileSync(LOG, `${JSON.stringify({ at: new Date().toISOString(), ...verdict.change })}\n`);
    city = verdict.city;
    for (const ear of ears) ear.write(`event: change\ndata: ${JSON.stringify(verdict.change)}\n\n`);
    answer(to, 200, verdict.change);
  } catch (e) { answer(to, 400, { why: [e instanceof SyntaxError ? "not JSON" : String(e)] }); }
}).listen(Number(port), "127.0.0.1", () => { console.log(`door on ${port}, ${Object.values(city).map((r) => Object.keys(r).length).join(" ")}`); });
setInterval(() => { for (const ear of ears) ear.write(": here\n\n"); }, 15000);
