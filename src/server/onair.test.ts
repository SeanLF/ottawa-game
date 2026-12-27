import assert from "node:assert/strict";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { onair } from "./onair.ts";

const serve = async (what: RequestListener) => {
  const s = createServer(what);
  await new Promise<void>((ok) => {
    s.listen(0, "127.0.0.1", ok);
  });
  return {
    at: `http://127.0.0.1:${(s.address() as AddressInfo).port}`,
    end: () => {
      s.closeAllConnections();
      s.close();
    },
  };
};
test("a station plays on without an end, stops when he stops, and only the stations of the list can be asked for", async () => {
  let left = 0;
  const station = await serve((from, to) => {
    if (from.url === "/hangs") return;
    if (from.url === "/page") {
      to.writeHead(200, { "content-type": "text/html" }).end("hello");
      return;
    }
    to.writeHead(200, { "content-type": "audio/aacp" });
    const beat = setInterval(() => to.write("la"), 20);
    to.on("close", () => {
      clearInterval(beat);
      left += 1;
    });
  });
  const air = onair(
      [
        { id: "one", from: `${station.at}/air` },
        { id: "hangs", from: `${station.at}/hangs` },
        { id: "page", from: `${station.at}/page` },
      ],
      300,
    ),
    ours = await serve((from, to) => {
      void air((from.url ?? "").slice(1), to);
    });
  try {
    const off = new AbortController(),
      r = await fetch(`${ours.at}/one`, { signal: off.signal }),
      reader = r.body!.getReader();
    assert.deepEqual([r.status, r.headers.get("content-type")], [200, "audio/aac"]);
    assert.equal(new TextDecoder().decode((await reader.read()).value).slice(0, 2), "la");
    off.abort();
    for (let k = 0; k < 40 && !left; k += 1) await new Promise((ok) => setTimeout(ok, 25));
    assert.equal(left, 1, "the station is left when he leaves");
    assert.deepEqual(
      await Promise.all(
        ["hangs", "page", "http://elsewhere", ""].map(async (id) => (await fetch(`${ours.at}/${id}`)).status),
      ),
      [504, 502, 404, 404],
    );
  } finally {
    ours.end();
    station.end();
  }
});
