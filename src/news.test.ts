import assert from "node:assert/strict";
import { createServer, type ServerResponse } from "node:http";
import { test } from "node:test";
import { aside, type Line, listen } from "./news.ts";

test("a tab whose data server was away still picks up the next build", async () => {
  let build = "1", up = true, reloads = 0, over = false;
  const open = new Set<ServerResponse>(), server = createServer((_, res) => {
    if (!up) { res.writeHead(500).end(); return; }
    res.writeHead(200, { "content-type": "text/event-stream" }).write(`retry: 10\nevent: build\ndata: ${build}\n\n`);
    open.add(res);
  });
  await new Promise<void>((done) => { server.listen(0, "127.0.0.1", done); });
  const at = server.address(), url = `http://127.0.0.1:${typeof at === "object" && at ? at.port : 0}`, wait = (ms: number) => new Promise((done) => { setTimeout(done, ms); });
  const line = (): Line => {
    const ears = new Map<string, (e: { data?: string }) => void>(), me: Line = { readyState: 0, addEventListener: (n, f) => { ears.set(n, f); }, close: () => {} };
    fetch(url).then(async (r) => {
      if (!r.ok || !r.body) throw new Error("away");
      for await (const part of r.body.pipeThrough(new TextDecoderStream())) for (const [, name, data] of part.matchAll(/event: (\w+)\ndata: (\w+)/g)) ears.get(name)?.({ data });
      throw new Error("ended");
    }).catch(() => { me.readyState = 2; ears.get("error")?.({}); });
    return me;
  };
  listen(line, () => { reloads += 1; }, (f) => { if (!over) setTimeout(f, 20); });
  await wait(80);
  assert.equal(reloads, 0);
  up = false;
  for (const r of open) r.destroy();
  await wait(80);
  up = true;
  build = "2";
  await wait(120);
  over = true;
  for (const r of open) r.destroy();
  server.close();
  assert.equal(reloads, 1);
});
test("a line that stays open does not take one of the six connections to the page's own address", () => {
  const at = (hostname: string) => aside("/news", { protocol: "http:", hostname, port: "8317", origin: `http://${hostname}:8317` });
  assert.deepEqual([at("127.0.0.1"), at("localhost"), at("mac.example")], ["http://localhost:8317/news", "http://127.0.0.1:8317/news", "http://mac.example:8317/news"]);
});
