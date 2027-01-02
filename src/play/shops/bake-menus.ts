import { readFileSync, writeFileSync } from "node:fs";

interface Kitchen {
  from: string[];
  called: string[];
}
const [from] = process.argv.slice(2),
  read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")),
  { kitchens } = read<{ kitchens: Record<string, Kitchen> }>("src/play/shops/menus.json");
const never = ["Hopewell Eating Disorders", "Libyan Embassy", "Canadian Intergovernmental"];
const others = /grocery|market|sweet|convenience/i,
  doubtful = [
    "Al Pacino",
    "Stella Artois",
    "Takeout King",
    "Vitaly Foods",
    "Burrito Sensei",
    "Betsi Habesha",
    "Tao Asian Kitchen",
    "Southern Cross",
    "steak & sushi",
    "Uncle Tetsu's Japanese Cheesecake",
  ];
const also: Record<string, string> = Object.fromEntries(
  Object.entries({
    japanese: ["Umi Sushi & Teriyaki"],
    indian: ["Amaya"],
    chinese: ["Wang's Noodle House", "Jo Moon Ting Restaurant"],
    italian: ["Mangia Restaurant"],
    vegetarian: ["Veggirama Delices Sante"],
    pub: ["MacLaren's on", "The Cross On Elgin Roof Top Pub"],
    thai: ["Thaï Express", "Phuket Royal"],
    mexican: ["La Catrina", "Restaurant Texicasa"],
    burgers: ["Big Smoke Burger", "A&W", "A&W Canada", "A&W Restaurants", "McDonald's", "Wendy's"],
    bakery: ["Carlo’s Bake Shop Express", "Elina Patisserie"],
    diner: [
      "The King Eddy",
      "Wilf & Ada's",
      "Nickels Restaurant",
      "Mellos Supper Club",
      "Nate's Delicatessen",
      "Royal Cafeteria",
      "Forum Cafeteria",
      "Mary's Cafeteria",
    ],
    ribs: [
      "The Moose Is Loose BBQ",
      "Smoke Lake Ribs",
      "Honk & Smoke BBQ",
      "Long Portage Ribs",
      "Night Shift Ribs",
      "Crease & Grease BBQ",
    ],
    "lemonade-stand": ["Lemonade Stand"],
    "fried-dough": ["Fried Dough Stand"],
    "hot-stall": ["Hot Chocolate Stall"],
    "maple-stall": ["Maple Stall"],
    "bubble-tea": ["Bubblicity", "Bubblicity Tea Shop"],
    cafe: [
      "Cafe Mc Leod",
      "Cafe Nicole",
      "Cafe de la Promenade",
      "Cafe du Canada",
      "Sweet Potato Cafe",
      "Red Apron",
      "Plaza Cafe",
      "Urban Brew Cafe + Bar",
      "Muffin Plus",
    ],
  }).flatMap(([kitchen, names]) => names.map((n) => [n, kitchen])),
);
const tidy = (name: string) =>
    name
      .trim()
      .split(/\s+[-–|:]\s+|\s*\(|\s*[|,]\s*/)[0]
      .trim(),
  kinds = new Map<string, string[]>();
for (const {
  properties: { names, taxonomy },
} of read<{
  features: {
    properties: {
      names?: { primary?: string };
      taxonomy?: { hierarchy?: string[] };
    };
  }[];
}>(`${from}/ov_place.geojson`).features)
  if (names?.primary && taxonomy?.hierarchy?.[0] === "food_and_drink")
    kinds.set(tidy(names.primary), taxonomy.hierarchy);
const word = (name: string, w: string) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, "iu").test(name);
const cookOf = (name: string) =>
  Object.entries(kitchens).find(([, k]) => k.called.some((w) => word(name, w)))?.[0] ??
  Object.entries(kitchens).find(([, k]) => {
    const kind = kinds.get(name)?.at(-1);
    return kind !== undefined && k.from.includes(kind);
  })?.[0];
const food = [
    ...new Set(
      read<string[][]>(`${from}/shops2.json`)
        .filter((s) => s[5].startsWith("food_and_drink"))
        .map((s) => s[4]),
    ),
  ].sort(),
  all = food
    .filter((n) => !never.includes(n) && (also[n] || !others.test(n)) && !doubtful.includes(n))
    .flatMap((n) => {
      const k = also[n] ?? cookOf(n);
      return k ? [[n, k]] : [];
    });
for (const [n, k] of Object.entries(also)) if (kitchens[k] && !food.includes(n)) all.push([n, k]);
writeFileSync(
  "src/play/shops/bake-menus.json",
  `${JSON.stringify({ never, kitchens: Object.fromEntries(all) }, null, 1)}\n`,
);
console.log(
  food.length,
  "places,",
  all.length,
  "with a menu",
  Object.fromEntries(Object.keys(kitchens).map((k) => [k, all.filter(([, one]) => one === k).length])),
);
