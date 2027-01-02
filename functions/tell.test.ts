import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { written } from "../src/interface/app/fault-details.ts";
import { EACH, MOST, netOf, onRequestDelete, onRequestPost } from "./tell.ts";

const HOME = "https://bytown.example",
  good = {
    id: "0b8f4f0e-6a52-4f0e-9a44-0d5c7b1f3a10",
    text: "The bench is in the road",
    name: "Zoé",
    place: "Sparks Street",
    city: "Today",
    month: 7,
    hour: 13.5,
    x: 10,
    y: 8,
    link: `${HOME}/?x=10`,
    details: "",
  };
const box = () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("schema.sql", import.meta.url), "utf8"));
  const prepare = (sql: string) => {
    const s = db.prepare(sql);
    let args: (string | number)[] = [];
    const row = {
      bind: (...a: (string | number)[]) => {
        args = a;
        return row;
      },
      run: async () => ({ meta: { changes: Number(s.run(...args).changes) } }),
      first: async <T>() => (s.get(...args) ?? null) as T | null,
    };
    return row;
  };
  const ask = (body: unknown, origin: string | null = HOME, from = "1.2.3.4") => {
    const text = typeof body === "string" ? body : JSON.stringify(body);
    return onRequestPost({
      request: new Request(`${HOME}/tell`, {
        method: "POST",
        headers: {
          "content-length": String(Buffer.byteLength(text)),
          "cf-connecting-ip": from,
          ...(origin && { origin }),
        },
        body: text,
      }),
      env: { NOTES: { prepare } },
    }).then((r) => r.status);
  };
  const drop = async (body: unknown, origin = HOME) => {
    const text = JSON.stringify(body);
    return (
      await onRequestDelete({
        request: new Request(`${HOME}/tell`, {
          method: "DELETE",
          headers: { "content-length": `${text.length}`, origin },
          body: text,
        }),
        env: { NOTES: { prepare } },
      })
    ).status;
  };
  return { db, ask, drop, all: () => db.prepare("select * from notes").all() };
};
test("a note is kept once, however often the page sends it", async () => {
  const { ask, all } = box();
  assert.deepEqual([await ask(good), await ask(good)], [201, 201]);
  assert.equal(all().length, 1);
  assert.deepEqual([all()[0].text, all()[0].name, all()[0].state], [good.text, "Zoé", "new"]);
});
test("nothing is kept from another page, or when it is no note", async () => {
  const { ask, all } = box();
  assert.deepEqual(
    [
      await ask(good, "https://elsewhere.example"),
      await ask(good, null),
      await ask({ ...good, text: "??" }),
      await ask({ ...good, more: 1 }),
      await ask("{"),
      await ask({ ...good, details: "x".repeat(20000) }),
    ],
    [403, 403, 422, 422, 422, 413],
  );
  assert.equal(all().length, 0);
});
test("the day has an end, and a year too", async () => {
  const { db, ask, all } = box(),
    put = db.prepare(
      "insert into notes (id, at, text, name, place, city, month, hour, x, y, link, details) values (?, ?, '', '', '', '', 1, 1, 1, 1, '', '')",
    );
  put.run("old", Date.now() - 366 * 86400e3);
  for (let k = 0; k < MOST; k += 1) put.run(`n${k}`, Date.now() - 1000);
  assert.equal(await ask(good), 429);
  assert.equal(
    all().some((r) => r.id === "old"),
    false,
  );
});
test("the details say what he reads in the form", () => {
  assert.equal(
    written(
      { build: "abc", browser: "Chrome", chip: "M4", screen: "10 × 10", pad: "" },
      [16, 16, 50],
      ["TypeError: no (main.js:1:2)"],
    ),
    "Version: abc\nBrowser: Chrome\nGraphics: M4\nPicture: 10 × 10\nFrames: 63 per second, slowest 20\nError: TypeError: no (main.js:1:2)",
  );
});
test("one sender cannot use up the day for the others, and his address is not kept", async () => {
  const { db, ask, all } = box(),
    send = (k: number, from: string) =>
      ask({ ...good, id: crypto.randomUUID(), text: `${good.text} ${k}` }, HOME, from),
    seen = [];
  for (let k = 0; k < EACH + 2; k += 1) seen.push(await send(k, "1.2.3.4"));
  assert.deepEqual(seen.slice(EACH), [429, 429]);
  assert.equal(await send(99, "5.6.7.8"), 201);
  assert.equal(all().length, EACH + 1);
  assert.doesNotMatch(JSON.stringify([db.prepare("select * from senders").all(), all()]), /1\.2\.3\.4/);
});
test("one home is one sender, whichever of its addresses it uses", () => {
  assert.deepEqual(
    [
      "2001:db8:1:2:aaaa::1",
      "2001:0db8:0001:0002:ffff:1:2:3",
      "2001:db8:1:3::1",
      "2001:db8::1",
      "::ffff:1.2.3.4",
      "1.2.3.4",
    ].map(netOf),
    ["2001:db8:1:2", "2001:db8:1:2", "2001:db8:1:3", "2001:db8:0:0", "1.2.3.4", "1.2.3.4"],
  );
});
test("whoever has the number of a note may delete it, from this page only", async () => {
  const { ask, drop, all } = box(),
    other = "0b8f4f0e-6a52-4f0e-9a44-0d5c7b1f3a11";
  await ask(good);
  assert.deepEqual(
    [
      await drop({ id: good.id }, "https://elsewhere.example"),
      await drop({ id: "%" }),
      await drop(null),
      await drop({ id: other }),
    ],
    [403, 422, 422, 200],
  );
  assert.equal(all().length, 1);
  assert.equal(await drop({ id: good.id }), 200);
  assert.equal(all().length, 0);
});
