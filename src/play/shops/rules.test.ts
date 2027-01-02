import assert from "node:assert/strict";
import test from "node:test";
import { isDrawn } from "../../interface/hud/icon-svg.ts";
import { choices, haircuts, ready } from "../character/appearance-recipe.ts";
import { type Book, balance, fined, goodsOf, may, opened, table as purse } from "../money/rules.ts";
import { makeOf } from "../police/car-makes.ts";
import rides from "../police/rides.json" with { type: "json" };
import {
  armourOf,
  atOnce,
  bars,
  bought,
  buys,
  clerkSays,
  deskAt,
  doorTrade,
  lasts,
  looked,
  nextOf,
  receipt,
  sells,
  sold,
  suited,
  suitOf,
  table,
  tagged,
  tradeOf,
  used,
  type Ware,
  wareOf,
  wares,
} from "./rules.ts";

const jobs = purse.pays.map((p) => p.sum * p.job),
  least = Math.min(...jobs);
const get = (id: string): Ware => {
  const w = wareOf(id);
  assert.ok(w, id);
  return w;
};
const after = (...lines: ReturnType<typeof buys>[]): Book => [
  ...opened(null),
  ...lines.map((l, k) => ({ id: `${k}`, at: k + 1, ...l })),
];

test("one job pays for something in every shop", () => {
  for (const t of table.trades) assert.ok(Math.min(...sold(t).map((w) => w.price)) <= least, t.id);
});
test("from the lowest he can fall, one job brings him back to zero and one more pays for something in every shop", () => {
  const low = purse.floor;
  assert.equal(low + fined(low, 250000).sum, low);
  for (const job of jobs) {
    assert.ok(low + job >= 0);
    for (const t of table.trades)
      assert.ok(
        sold(t).some((w) => bars(w, low + job * 2, {}) === null),
        t.id,
      );
  }
});
test("nothing asks for a number of the same thing, for upkeep or for a repair", () => {
  const known = new Set([
    "hearts",
    "mends",
    "rounds",
    "armour",
    "wears",
    "ride",
    "sobers",
    "heals",
    "looks",
    "trains",
    "worth",
    "saves",
    "gift",
    "reads",
    "inks",
    "passes",
  ]);
  for (const w of wares) {
    assert.deepEqual(
      Object.keys(w)
        .filter((k) => k !== "line")
        .sort(),
      ["about", "gives", "id", "price", "says", "symbol"],
    );
    assert.ok(
      Object.keys(w.gives).every((g) => known.has(g)),
      w.id,
    );
    assert.deepEqual(buys(w).goods, atOnce(w) ? undefined : { [w.id]: 1 });
    if (lasts(w))
      for (const what of ["hearts", "mends", "rounds"] as const) assert.equal(nextOf(what, { [w.id]: 1 }), null);
  }
});
test("every ware is sold somewhere, has its symbol, and a car is one that the streets know", () => {
  for (const w of wares) {
    assert.ok(
      table.trades.some((t) => t.wares.includes(w.id)),
      w.id,
    );
    assert.ok(isDrawn(w.symbol), w.symbol);
    if (w.gives.ride) assert.ok(w.gives.ride.model in rides.takes, w.id);
  }
  for (const t of table.trades) for (const id of t.wares) assert.ok(wareOf(id), id);
});
test("every trade is reached: a kind has one for all its shops, and those for some names stand before it", () => {
  for (const [all, of] of [
    [table.trades.filter((t) => !t.door), tradeOf],
    [table.trades.filter((t) => t.door), doorTrade],
  ] as const) {
    const plain = all.filter((t) => !t.called).flatMap((t) => t.kinds);
    assert.equal(new Set(plain).size, plain.length);
    for (const [n, t] of all.entries())
      for (const kind of t.kinds)
        assert.ok(
          t.called ? !all.slice(0, n).some((o) => !o.called && o.kinds.includes(kind)) : of(kind) === t,
          `${t.id}: ${kind}`,
        );
  }
});
test("a shop sells what its name says", () => {
  const at = (kind: string, name: string): string | undefined => tradeOf(kind, name)?.id;
  assert.deepEqual(
    [
      at("hairdresser", "Golden Wave Tattoo Co."),
      at("hairdresser", "Crazy Nails"),
      at("hairdresser", "Main Barber"),
      at("hairdresser", "Bytown Shoe Repair"),
    ],
    ["tattoo", "spa", "hair", "cobbler"],
  );
  assert.deepEqual(
    [
      at("clothes", "Joe's Pawn Shop"),
      at("clothes", "Zara"),
      at("sports", "Cycos"),
      at("supermarket", "The Beer Store"),
      at("supermarket", "Asia Market"),
    ],
    ["pawn", "clothes", "bikes", "liquor", "market"],
  );
  assert.equal(at("police", ""), undefined);
  assert.ok(clerkSays("police") !== clerkSays("embassy") && clerkSays("embassy").length > 0);
});
test("on the pavement a hotel has rooms, a gym classes and a dealer cars, and what only sounds like one has nothing", () => {
  const at = (sort: string, name: string): string | undefined => doorTrade(sort, name)?.id,
    sleeps = "travel_and_transportation/hotel",
    gym = "health_care/gym",
    garage = "services_and_business/automotive_service";
  assert.deepEqual(
    [
      at(sleeps, "Novotel Ottawa"),
      at("x/lodging", "Saintlo Ottawa Jail Hostel"),
      at("x/lodging", "Ottawa Backpackers Inn"),
      at("x/bed_and_breakfast", "McGee's Inn"),
      at("x/lodging", "Queen Towers Apartments"),
    ],
    ["hotel", "jail", "hostel", "inn", undefined],
  );
  assert.deepEqual(
    [
      at(gym, "GoodLife Fitness"),
      at(gym, "Upward Dog Yoga Centre"),
      at("x/fitness_studio", "Astanga Yoga"),
      at("x/sport_or_fitness_facility", "Siempre Tango"),
      at("x/sport_or_fitness_facility", "Off-Grid School"),
    ],
    ["workout", "yoga", "yoga", "dance", undefined],
  );
  assert.deepEqual(
    [
      at("x/auto_dealer", "Dupont & Dupont Ford"),
      at(garage, "Midas"),
      at(garage, "Ideal Parking"),
      at("x/theatre_venue", "Department of Theatre"),
      at("x/theatre_venue", "Carleton Dominion-Chalmers Centre"),
    ],
    ["dealer", "garage", undefined, undefined, undefined],
  );
  assert.equal(tradeOf("hotel"), null);
  const desk = table.trades.flatMap((t) => t.desks ?? [])[0];
  assert.equal(deskAt(desk.at[0] + 1, desk.at[1], 4)?.trade.id, "hotel");
  assert.equal(deskAt(desk.at[0] + 9, desk.at[1], 4), null);
});
test("a car costs what its make is worth, and has its name", () => {
  for (const {
    id,
    says,
    price,
    gives: { ride },
  } of wares) {
    const make = ride && makeOf(ride.model, ride.paint);
    if (make) assert.deepEqual([says, price], [make.name, make.worth], id);
  }
});
test("rounds are sold in sports shops and the department store alone, and nowhere near a pram", () => {
  assert.deepEqual(
    table.trades
      .filter((t) => t.wares.includes("rounds"))
      .map((t) => t.id)
      .sort(),
    ["big", "sport"],
  );
});
test("money in the bank is out of reach of a fine, and comes back whole", () => {
  const bank = tradeOf("bank"),
    [small] = bank ? sold(bank).map((w) => tagged(w, bank, "Any Bank")) : [];
  assert.ok(bank && small);
  const book = after(buys(small)),
    less = balance(book),
    after2: Book = [...book, { id: "f", at: 5, ...fined(less, 5000) }];
  assert.equal(balance(after2), purse.floor);
  assert.equal(may(after2, sells(small)), true);
  assert.equal(sells(small).sum, small.price);
  for (const t of table.trades) if (t.id !== "bank") assert.ok(!bought(t).some((w) => w.gives.saves), t.id);
});
test("a pawn shop takes whatever he can carry for less, and nobody takes a tattoo", () => {
  const pawn = table.trades.find((t) => t.takes);
  assert.ok(pawn);
  assert.ok(bought(pawn).some((w) => w.id === "parka") && bought(pawn).some((w) => w.id === "abstract"));
  for (const w of bought(pawn)) assert.ok(sells(tagged(w, pawn, "Any")).sum < w.price, w.id);
  for (const t of table.trades) assert.ok(!bought(t).some((w) => w.gives.inks || atOnce(w)), t.id);
});
test("a thing of worth has its own price in every shop, always the same there, and only the way to another shop pays", () => {
  const trade = tradeOf("jewelry"),
    ring = get("ring-gold"),
    shops = Array.from({ length: 40 }, (_, k) => `Jeweller ${k}`);
  assert.ok(trade);
  const all = shops.map((s) => tagged(ring, trade, s)),
    tags = all.map((w) => w.price);
  assert.deepEqual(
    all,
    shops.map((s) => tagged(ring, trade, s)),
  );
  assert.ok(new Set(tags).size > 5 && Math.min(...tags) >= ring.price * 0.87 && Math.max(...tags) <= ring.price * 1.13);
  assert.ok(Math.max(...all.map((w) => sells(w).sum)) > Math.min(...tags));
  for (const t of table.trades)
    for (const w of sold(t)) {
      const here = tagged(w, t, "Any");
      assert.ok(sells(here).sum <= here.price, `${t.id}: ${w.id}`);
    }
});
test("the hairdresser changes the hair and nothing else, and does not sell him the colour he has", () => {
  const me = ready(choices.hairs.man[0]),
    red = get("dye-red"),
    next = looked(me, red.gives.looks ?? {});
  assert.deepEqual(next, { ...me, hairColour: "red" });
  assert.equal(bars(red, 9999, {}, false, next), "You have that already.");
  assert.equal(bars(red, 9999, {}, false, me), null);
  const cut = get("haircut").gives.looks ?? {},
    seen = new Set<string>();
  let who = me;
  for (const _ of haircuts("man")) {
    who = looked(who, cut);
    seen.add(who.hair);
  }
  assert.equal(seen.size, haircuts("man").length);
  for (const [body, hair] of [
    ["man", "Male_Adult_15"],
    ["woman", "Female_Adult_06"],
  ] as const)
    assert.equal(
      looked({ ...ready(choices.faces[body][0]), hair }, cut).hair,
      hair,
      "nobody takes off what he covers his head with",
    );
});
test("he cannot buy what he cannot pay, nor sell what he does not have, nor own a coat twice", () => {
  const book = after(buys(get("parka")));
  assert.equal(balance(book), purse.starts - get("parka").price);
  assert.equal(may(book, buys(get("wool"))), false);
  assert.equal(may(book, sells(get("wool"))), false);
  assert.equal(bars(get("wool"), balance(book), goodsOf(book)), "You need $100 more.");
  assert.equal(bars(get("parka"), 9999, goodsOf(book)), "It is yours already.");
  assert.equal(bars(get("sandwich"), 9999, { sandwich: 3 }), null);
});
test("nobody gets rich by buying and selling", () => {
  for (const w of wares) assert.ok(buys(w).sum + sells(w).sum <= 0, w.id);
});
test("the small box is opened before the large one, and then it is gone", () => {
  const book = after(buys(get("tin")), buys(get("plasters"))),
    one = nextOf("mends", goodsOf(book));
  assert.equal(one?.id, "plasters");
  assert.deepEqual(goodsOf([...book, { id: "x", at: 9, ...used(get("plasters")) }]), { tin: 1 });
  assert.equal(nextOf("rounds", goodsOf(book)), null);
});
test("what he wears changes the coat and leaves his trousers and gloves, and goes with the sale", () => {
  const suit = suitOf("parka", { parka: 1 });
  assert.ok(suit);
  assert.deepEqual(suited([1, 2, 3, 2 + 16 * 5], suit), [0x9c2320, 0xe6dfd0, 3, 1 + 4 + 8 + 16 * 5]);
  assert.equal(suitOf("parka", {}), null);
  assert.equal(suitOf("tin", { tin: 1 }), null);
  assert.equal(suitOf(null, { parka: 1 }), null);
});
test("a vest helps once, whatever else he has", () => {
  assert.equal(armourOf({}), 1);
  assert.equal(armourOf({ vest: 1, tin: 2 }), get("vest").gives.armour);
});
test("the note after a visit says what changed, and nothing when he took it back", () => {
  const s = get("sandwich"),
    p = get("parka");
  assert.deepEqual(receipt([buys(s), buys(s), buys(p)], 30), {
    title: `Bought for $${2 * s.price + p.price}`,
    line: "Sandwich to go (2), Red parka. You have $30.",
  });
  assert.deepEqual(receipt([sells(p)], 340), { title: "Sold for $140", line: "Red parka. You have $340." });
  assert.equal(receipt([buys(p), sells(p)], 200), null);
  assert.equal(receipt([], 200), null);
  assert.deepEqual(receipt([buys(get("haircut")), buys(get("water")), buys(get("water"))], 10), {
    title: "Bought for $48",
    line: "Haircut, Bottle of water (2). You have $10.",
  });
  assert.equal(receipt([buys(get("deposit"))], 150)?.title, "Put in $50");
  assert.equal(receipt([sells(get("deposit"))], 150)?.title, "Took out $50");
});
