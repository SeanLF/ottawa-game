import assert from "node:assert/strict";
import { test } from "node:test";
import { blockIn, type Blueprint, edgesIn, tallOn } from "./blueprint.ts";
import { HALLS } from "./halls.ts";

type Deck = Blueprint["decks"][number];
type Stair = Blueprint["stairs"][number];
const room = (id: string, level: number, box: [number, number, number, number]) =>
  ({ id, level, box, sides: 4 }) as Blueprint["rooms"][number];
const deck = (level: number, boxes: Deck["boxes"]) =>
  ({ name: "gallery", level, room: "atrium", boxes, rail: "iron", thick: 0.4 }) as Deck;
const flight = (box: Stair["box"], rail?: Stair["rail"]) => ({ box, rail, levels: [1, 2], up: "back" }) as Stair;
const atrium = room("atrium", 1, [0, 0, 10, 10]),
  long = (list: ReturnType<typeof edgesIn>): number =>
    list.reduce((s, [a, b, c, d]) => s + Math.hypot(c - a, d - b), 0);

test("a gallery all round a room has its rail only round the open middle", () => {
  const ring = deck(2, [
      [0, 0, 10, 2],
      [0, 8, 10, 10],
      [0, 2, 2, 8],
      [8, 2, 10, 8],
    ]),
    edges = edgesIn({ rooms: [atrium], decks: [ring], stairs: [] }, ring);
  assert.ok(Math.abs(long(edges) - 24) < 0.2, `${long(edges)} m of rail round a hole of 6 by 6 m`);
  for (const [a, b, c, d] of edges) for (const v of [a, b, c, d]) assert.ok(v > 1.9 && v < 8.1, "no rail at a wall");
});
test("the rail leaves a gap where a flight of stairs arrives", () => {
  const front = deck(2, [[0, 0, 10, 3]]),
    h = { rooms: [atrium], decks: [front] };
  const shut = long(edgesIn({ ...h, stairs: [] }, front)),
    open = long(edgesIn({ ...h, stairs: [flight([4, 3, 6, 8], "glass")] }, front));
  assert.ok(Math.abs(shut - 10) < 0.1 && shut - open > 1.7 && shut - open < 2.3, `${shut} m, with the stair ${open} m`);
});
test("a tall room counts on the level of its gallery, not on its own", () => {
  const h = { rooms: [atrium, room("shop", 2, [20, 0, 30, 10])], decks: [deck(2, [[0, 0, 10, 2]])], stairs: [] };
  assert.deepEqual(
    tallOn(h, 2).map((r) => r.id),
    ["atrium"],
  );
  assert.deepEqual(tallOn(h, 1), []);
});
test("a flight between iron rails that starts on the floor of a room is a block, one of glass hangs free", () => {
  const h = { rooms: [atrium] };
  assert.equal(blockIn(h, flight([4, 3, 6, 8], "iron")), true);
  assert.equal(blockIn(h, flight([4, 3, 6, 8], "glass")), false);
  assert.equal(blockIn(h, flight([20, 3, 22, 8], "iron")), false);
});
test("no edge of a hanging floor is open to the drop in any hall", () => {
  for (const h of HALLS)
    for (const d of h.decks)
      assert.ok(
        edgesIn(h, d).every(([a, b, c, e]) => Math.hypot(c - a, e - b) > 0.05),
        `${h.id}, ${d.name}`,
      );
});
