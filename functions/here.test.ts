import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestGet } from "./here.ts";

const HOME = "https://ottawa.example";
const knock = async (headers: Record<string, string>) => {
  const went: Request[] = [];
  const r = await onRequestGet({
    request: new Request(`${HOME}/here`, { headers }),
    env: {
      ROOM: {
        idFromName: (n) => n,
        get: () => ({
          fetch: async (q) => {
            went.push(q);
            return new Response("in");
          },
        }),
      },
    },
  });
  return { status: r.status, went };
};
test("the room hears a network and nothing else of a visitor", async () => {
  const { status, went } = await knock({
    upgrade: "websocket",
    origin: HOME,
    "cf-connecting-ip": "2001:db8:1:2:aaaa::1",
    "user-agent": "Some browser",
    cookie: "a=b",
  });
  assert.equal(status, 200);
  assert.ok(
    [...went[0].headers.keys()].every((k) =>
      ["upgrade", "connection", "sec-websocket-key", "sec-websocket-version", "net"].includes(k),
    ),
  );
  assert.equal(went[0].headers.get("net"), "2001:db8:1:2");
});
test("another page and a plain question do not get in", async () => {
  assert.deepEqual(
    [
      (await knock({ upgrade: "websocket", origin: "https://elsewhere.example" })).status,
      (await knock({ origin: HOME })).status,
    ],
    [403, 426],
  );
});
