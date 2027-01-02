import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { type Book, balance, fined, may, opened, table as purse } from "../purse/rules.ts";
import { ate, bill, credit, dishOf, heals, menuOf, never, pays, table } from "./menus.ts";

const PHOTOS = new URL("../../../builder/page/models/menus/", import.meta.url);
const dishes = Object.keys(table.dishes).map(dishOf),
  priced = dishes.filter((d) => d.price !== null),
  JUNE = 6,
  JANUARY = 1,
  APRIL = 4;
test("every dish stands on a menu, every menu names only dishes, and each has its photo", () => {
  const on = new Set(Object.values(table.kitchens).flatMap((k) => k.sections.flatMap((s) => s.dishes)));
  assert.deepEqual([...on].sort(), Object.keys(table.dishes).sort());
  if (existsSync(PHOTOS)) for (const d of dishes) assert.ok(existsSync(new URL(`${d.id}.webp`, PHOTOS)), d.id);
});
test("a row of a menu has four dishes, so the page has no hole", () => {
  for (const k of Object.values(table.kitchens)) for (const s of k.sections) assert.equal(s.dishes.length, 4, s.says);
});
test("the dearer the dish, the more health, and never more than all of it", () => {
  for (const a of priced)
    for (const b of priced)
      if ((a.price ?? 0) > (b.price ?? 0)) assert.ok(heals(a, APRIL) >= heals(b, APRIL), `${a.id} ${b.id}`);
  for (const d of priced) assert.ok(heals(d, JANUARY) > 0 && heals(d, JANUARY) <= 100, d.id);
});
test("something hot does more in January, something cold in June", () => {
  const [pho, noodles] = [dishOf("pho"), dishOf("vermicelli")];
  assert.ok(heals(pho, JANUARY) > heals(pho, JUNE));
  assert.ok(heals(noodles, JUNE) > heals(noodles, JANUARY));
});
test("who owes all that a fine can take still eats, and water is always free", () => {
  assert.equal(pays(6, purse.floor), "tab");
  assert.equal(pays(6, 6), "cash");
  assert.equal(pays(6, table.tab), null);
  assert.equal(pays(0, table.tab), "cash");
  for (const k of Object.values(table.kitchens)) assert.ok(k.sections.some((s) => s.dishes.includes("tap-water")));
});
test("the purse lets the tab through, and nothing else below zero", () => {
  const book: Book = [...opened(null), { id: "a", at: 1, sum: purse.floor - purse.starts, says: "Fine" }],
    snack = ate(dishOf("baklava"));
  assert.equal(balance(book), purse.floor);
  assert.equal(may(book, snack), false);
  assert.equal(may(book, snack, table.tab), true);
  assert.equal(may(book, { sum: table.tab - purse.floor - 1, says: "" }, table.tab), false);
});
test("a fine never pays back what he ate on the tab", () => {
  assert.equal(fined(table.tab, 500).sum, 0);
});
test("one job is enough for a meal again after the longest tab", () => {
  assert.equal(pays(20, table.tab + Math.min(...purse.pays.map((p) => p.sum * p.job))), "tab");
});
test("the line over the menu speaks of the tab only when he needs it", () => {
  const menu = menuOf("Perfection");
  assert.ok(menu);
  assert.equal(menu.id, "vegetarian");
  assert.equal(credit(menu, 200), null);
  assert.equal(credit(menu, -200), "What you cannot pay goes on the tab. There is room for $60 more.");
  assert.equal(credit(menu, 6), "What you cannot pay goes on the tab. There is room for $260 more.");
  assert.equal(credit(menu, table.tab), "Your tab is as long as the menu. The water is still free.");
});
test("the map calls some places food that are none, and they have no menu", () => {
  assert.ok(never("Hopewell Eating Disorders"));
  assert.equal(menuOf("Hopewell Eating Disorders"), null);
  assert.equal(menuOf("Nowhere"), null);
});
test("a place whose name says another trade than the map gets no menu that would be wrong", () => {
  for (const name of ["India Grocery", "Sweet Art", "Mad Radish"]) assert.equal(menuOf(name), null, name);
});
test("the name of a place goes before its sort on the map", () => {
  assert.equal(menuOf("Bravo Bravo Bar & Ristorante")?.id, "italian");
  assert.equal(menuOf("Matsu Shushi")?.id, "japanese");
});
test("who eats no meat finds a meal in every kitchen", () => {
  for (const [id, k] of Object.entries(table.kitchens))
    assert.ok(
      k.sections.some((s) => s.dishes.map(dishOf).some((d) => d.veg && (d.price ?? 0) >= 7)),
      id,
    );
});
test("the note after a meal names what he had and leaves the water out", () => {
  assert.deepEqual(bill([dishOf("falafel"), dishOf("tap-water"), dishOf("mint-tea")], 188), {
    title: "A meal for $12",
    line: "Falafel, Mint tea. You have $188.",
  });
  assert.equal(
    bill([dishOf("falafel"), dishOf("mint-tea"), dishOf("falafel")], -20)?.line,
    "Falafel (2), Mint tea. You owe $20.",
  );
  assert.equal(bill([dishOf("tap-water")], 200), null);
});
