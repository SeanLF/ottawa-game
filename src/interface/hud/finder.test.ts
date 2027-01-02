import assert from "node:assert/strict";
import { test } from "node:test";
import { named } from "../../life/events/event-schedule.ts";
import { WORLD } from "../../place/nature/distance/quadtree.ts";
import type { Row as Street } from "./address.ts";
import { alone, finder, type Row } from "./finder.ts";
import { known } from "./known-places.ts";

const here = { x: 0, y: 0 },
  flat = (f: ReturnType<typeof finder>, text: string, from = here) => f.search(text, from).flat();
const small = finder([
  ["Hill North", "Hill Nord; Hill", "area", 9000, 0, 3],
  ["Hill South", "Hill Sud; Hill", "area", 8000, 0, 3],
  ["Capital", "", "area", 0, 0, 5],
  ["Tim's", "", "food", 500, 0, 0],
  ["Tim's", "", "food", 9000, 0, 0],
  ["Tim's", "", "food", 2000, 0, 0],
  ["Tim's", "", "food", 5000, 0, 0],
  ["Tim's Street Bakery", "", "food", 10, 0, 0],
  ["Place-d'Orléans", "", "station", 7000, 0, 3],
  ["Centre Rideau", "", "mall", 400, 0, 3],
  ["Main Street", "", "street", 1300, 0, 0, [[1300, -900, 1300, 900]]],
  ["Smyth Road", "Main Street", "street", 200, 0, 2, [[200, 0, 300, 0]]],
]);
const names = (text: string) => flat(small, text).map((f) => f.name);
test("a name is found with or without accents, apostrophes, capitals, abbreviations and small typing errors, in French and English", () => {
  for (const text of [
    "place d'orléans",
    "place d’orleans",
    "place dorleans",
    "Orleans Place",
    "PLACE D ORLEANS",
    "place orlaens",
  ])
    assert.equal(names(text)[0], "Place-d'Orléans", text);
  for (const text of ["hill sud", "hill s", "hill south", "hil south"])
    assert.equal(names(text)[0], "Hill South", text);
  for (const text of ["rideau center", "centre rideau", "ridau"]) assert.equal(names(text)[0], "Centre Rideau", text);
  assert.deepEqual(names("quite another word"), []);
});
test("an exact name comes first, and of equal names the nearest", () => {
  assert.deepEqual(names("hill").slice(0, 2), ["Hill South", "Hill North"]);
  assert.equal(names("main street")[0], "Main Street");
  assert.deepEqual(
    flat(small, "tim's").map((f) => Math.round(f.far)),
    [500, 10, 2000, 5000],
  );
  assert.equal(flat(small, "main street", { x: 1200, y: 800 })[0].far, 100);
  assert.deepEqual(
    flat(small, "main street", { x: 1200, y: 800 })
      .slice(0, 1)
      .map((f) => [f.x, f.y]),
    [[1300, 800]],
  );
});
test("equal names say where they are, others do not repeat it", () => {
  assert.deepEqual(
    flat(small, "tim's", { x: 8500, y: 0 }).map((f) => [f.name, f.x, f.area]),
    [
      ["Tim's", 9000, "Hill North"],
      ["Tim's", 5000, "Hill South"],
      ["Tim's", 2000, "Hill South"],
      ["Tim's Street Bakery", 10, undefined],
    ],
  );
  assert.equal(flat(small, "centre rideau")[0].area, undefined);
});

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  ask = <T>(name: string) =>
    fetch(`${CITY}/models/${name}`).then(
      (r) => (r.ok ? (r.json() as Promise<T>) : null),
      () => null,
    );
const list = await ask<Row[]>("finds-names-2.json"),
  streets = await ask<Street[]>("finds-homes-1.json");
test("nothing the search offers lies beyond the ground the page draws", {
  skip: list && streets ? false : "the data server is away",
}, () => {
  const beyond = (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y)) > WORLD;
  assert.deepEqual(
    (list ?? []).filter((r) => beyond(r[3], r[4])).map(([name]) => name),
    [],
  );
  assert.deepEqual(
    (streets ?? [])
      .filter(([, homes]) => {
        let x = 0,
          y = 0;
        return homes.some((_, k) => {
          if (k % 3) return false;
          x += Number(homes[k + 1]);
          y += Number(homes[k + 2]);
          return beyond(x, y);
        });
      })
      .map(([street]) => street),
    [],
  );
});
test("the city's own list knows the places people ask for", { skip: list ? false : "the data server is away" }, () => {
  const city = finder([...known.map((k): Row => [k.name, k.also, "landmark", k.at[0], k.at[1], 4]), ...(list ?? [])]);
  for (const [text, name, kind] of [
    ["chapel hill south", "Chapel Hill South", "area"],
    ["rideau centre", "Rideau Centre", "landmark"],
    ["national gallery", "National Gallery of Canada", "sight"],
    ["parliament", "Parliament Hill", "landmark"],
    ["byward market", "ByWard Market", "landmark"],
    ["marche by", "ByWard Market", "landmark"],
    ["orleans", "Orléans", "area"],
    ["kanata", "Kanata", "area"],
    ["hull", "Hull", "area"],
    ["lansdowne", "Lansdowne", "landmark"],
    ["uottawa", "uOttawa", "station"],
    ["maclaren st", "MacLaren Street", "street"],
    ["chaple hill south", "Chapel Hill South", "area"],
    ["tims", "Tim Hortons", "food"],
  ]) {
    const [first] = flat(city, text);
    assert.deepEqual([first?.name, first?.kind], [name, kind], text);
  }
});

test("a hospital that the map data puts in three wrong spots is found where it stands", () => {
  const known = [
    { name: "Civic Hospital", also: "Ottawa Civic Hospital", alone: true },
    { name: "Library", also: "" },
  ];
  const rows: Row[] = [
    ["Ottawa Civic Hospital", "", "place", 5, 5, 1],
    ["Civic Hospital", "", "area", 9, 9, 3],
    ["Library", "", "place", 7, 7, 1],
  ];
  assert.deepEqual(
    alone(rows, known).map(([name, , kind]) => `${name} ${kind}`),
    ["Civic Hospital area", "Library place"],
  );
  const first = finder([
    ["Civic Hospital", "Ottawa Civic Hospital", "landmark", 100, 0, 4],
    ...alone(rows, known),
  ]).search("ottawa civic hospital", { x: 0, y: 0 })[0][0];
  assert.deepEqual([first.kind, first.x], ["landmark", 100]);
});
test("every show and festival is found by its own name, also right beside a landmark it is known by", () => {
  const all = finder([
    ["Parliament Hill", "Centre Block; Peace Tower", "landmark", -166, 420, 4],
    ["Major's Hill Park", "", "landmark", -80, 700, 4],
    ...named.map(({ name, also, see: [x, y] }): Row => [name, also, "feast", x, y, 4]),
  ]);
  for (const {
    name,
    see: [x, y],
  } of named)
    assert.ok(
      flat(all, name, { x, y }).some((f) => f.name === name && f.kind === "feast"),
      name,
    );
  assert.ok(flat(all, "light show").some((f) => f.name === "Parliament Light Show"));
});
