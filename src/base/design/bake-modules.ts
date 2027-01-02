import { writeFileSync } from "node:fs";

type Recipe = [name: string, bay: [number, number], timber: string, cloth: string, eave: number, ...rows: string[][]];
interface Element {
  type: string;
  props: Record<string, unknown>;
  children: string[];
}
const S: Recipe[] = [
  [
    "Market row",
    [3.2, 4],
    "larch",
    "ochre",
    0.9,
    ["scatter", "Shopfront*5 Entrance Seat"],
    ["scatter", "Window*4 BowWindow*2 Balcony*2"],
    ["alternate", "Loggia Window"],
  ],
  [
    "Loggia house",
    [3.4, 4.4],
    "cedar",
    "cream",
    1.2,
    ["repeat", "Arcade*4 Entrance"],
    ["repeat", "Loggia*4 Louvre*1.5 Doors*2"],
  ],
  [
    "Garden stair",
    [3, 3.8],
    "silver",
    "pine",
    0.6,
    ["scatter", "Seat*3 Entrance*2 GreenWall"],
    ["alternate", "Balcony GreenWall Doors"],
    ["scatter", "Loggia*2 Louvre"],
  ],
  [
    "Workshop",
    [3.6, 4.8],
    "char",
    "brick",
    0.5,
    ["alternate", "Shopfront Arcade"],
    ["repeat", "Louvre*2 Window*3 BowWindow*1.5"],
  ],
  [
    "Red house",
    [2.8, 3.4],
    "red",
    "cream",
    0.7,
    ["scatter", "Seat*2 Entrance*1.3 Boards*1.5"],
    ["scatter", "Window*5 Boards*2 Balcony"],
  ],
  [
    "Arch hall",
    [3.6, 4.6],
    "ash",
    "teal",
    1,
    ["repeat", "Arch*5 Entrance"],
    ["repeat", "Doors*3 Window*2"],
    ["repeat", "Loggia"],
  ],
  [
    "Painted school",
    [3.2, 4.2],
    "larch",
    "plum",
    0.8,
    ["alternate", "Mural Seat Entrance"],
    ["scatter", "Window*4 Mural*1.6 Loggia"],
    ["alternate", "Louvre Window"],
  ],
  ["Tea house", [3, 3.6], "char", "pine", 1.4, ["alternate", "Arcade Entrance"], ["repeat", "Louvre*4 Loggia*2"]],
  [
    "Baker",
    [3.2, 3.8],
    "ash",
    "brick",
    0.7,
    ["repeat", "Shopfront*4 Seat*1.5 Entrance"],
    ["scatter", "Window*3 Boards Doors*2"],
    ["scatter", "Window GreenWall"],
  ],
  [
    "Green tenement",
    [3, 3.8],
    "cedar",
    "ochre",
    0.6,
    ["scatter", "Entrance*2 Seat*2 Shopfront"],
    ["repeat", "GreenWall*2 Balcony*4 Window*2"],
    ["repeat", "Balcony*3 Loggia"],
  ],
  [
    "Canal arcade",
    [3.8, 4.8],
    "silver",
    "teal",
    1.1,
    ["repeat", "Arch"],
    ["alternate", "BowWindow Window"],
    ["alternate", "Doors Louvre"],
  ],
  [
    "Library",
    [3.4, 4.2],
    "red",
    "ochre",
    0.9,
    ["alternate", "Arch Seat"],
    ["repeat", "Doors*3 BowWindow*2"],
    ["repeat", "Louvre*2 Doors"],
  ],
  [
    "Weaver",
    [3, 3.6],
    "larch",
    "teal",
    1,
    ["scatter", "Shopfront*3 Arcade*2 Entrance"],
    ["scatter", "Balcony*3 Louvre*2 Window*2"],
    ["repeat", "Loggia*2 Balcony"],
  ],
  [
    "Clinic",
    [3.4, 4.2],
    "ash",
    "pine",
    0.6,
    ["alternate", "Seat Entrance Mural"],
    ["repeat", "Window*2 Loggia*2"],
    ["scatter", "GreenWall Window Loggia"],
  ],
];
const plants: Record<string, number> = {
  Louvre: 0,
  GreenWall: 1,
  Shopfront: 0.6,
  Mural: 0.6,
  Arch: 0.6,
  BowWindow: 0.55,
  Boards: 0.6,
};
writeFileSync(
  new URL("./building-styles.json", import.meta.url),
  `${JSON.stringify(
    S.map(([name, bay, timber, cloth, eave, ...rows]) => {
      const elements: Record<string, Element> = {
        house: { type: "House", props: { name, bay, timber, cloth, eave }, children: [] },
      };
      rows.forEach(([rhythm, list], k) => {
        const floors = ["ground", "middle", "top"][k];
        elements.house.children.push(floors);
        elements[floors] = { type: "Row", props: { floors, rhythm }, children: [] };
        list.split(" ").forEach((w, q) => {
          const [type, weight = 1] = w.split("*"),
            id = `${floors}${q}`;
          elements[floors].children.push(id);
          elements[id] = { type, props: { weight: Number(weight), plants: plants[type] ?? 0.85 }, children: [] };
        });
      });
      return { root: "house", elements };
    }),
    null,
    1,
  )}\n`,
);
