/** Which kitchen each place of the map has: node src/shops/kitchens.mjs <folder with shops2.json and ov_place.geojson>. The places are Overture's; menus.json says which of its categories cook what. */
import { readFileSync, writeFileSync } from "node:fs";

const [from] = process.argv.slice(2), read = (path) => JSON.parse(readFileSync(path, "utf8")), { kitchens } = read("src/shops/menus.json");
/** Places that the map calls food and that are none. */
const never = ["Hopewell Eating Disorders", "Libyan Embassy", "Canadian Intergovernmental"];
/** Places whose name says something else than what the map says they cook: they get no menu before there is one that fits. */
const others = /grocery|bakery|market|sweet|pizza/i, doubtful = ["Al Pacino", "Stella Artois"];
const tidy = (name) => name.trim().split(/\s+[-–|:]\s+|\s*\(|\s*[|,]\s*/)[0].trim(), kinds = new Map();
for (const { properties: { names, taxonomy } } of read(`${from}/ov_place.geojson`).features) if (names?.primary && taxonomy?.hierarchy?.[0] === "food_and_drink") kinds.set(tidy(names.primary), taxonomy.hierarchy);
const word = (name, w) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, "iu").test(name);
const cookOf = (name) => Object.entries(kitchens).find(([, k]) => k.called.some((w) => word(name, w)))?.[0] ?? Object.entries(kitchens).find(([, k]) => k.from.includes(kinds.get(name)?.at(-1)))?.[0];
const food = [...new Set(read(`${from}/shops2.json`).filter((s) => s[5].startsWith("food_and_drink")).map((s) => s[4]))].sort(), all = food.filter((n) => !never.includes(n) && !others.test(n) && !doubtful.includes(n)).flatMap((n) => { const k = cookOf(n); return k ? [[n, k]] : []; });
writeFileSync("src/shops/kitchens.json", `${JSON.stringify({ never, kitchens: Object.fromEntries(all) }, null, 1)}\n`);
console.log(food.length, "places,", all.length, "with a menu", Object.fromEntries(Object.keys(kitchens).map((k) => [k, all.filter(([, one]) => one === k).length])));
