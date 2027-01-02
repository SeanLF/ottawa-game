import { defineCatalog, defineSchema } from "@json-render/core";
import { z } from "zod";

const timbers = ["larch", "cedar", "ash", "silver", "char", "red"] as const;
const cloths = ["ochre", "brick", "pine", "cream", "teal", "plum"] as const;
const share = {
  weight: z.number().min(0.1).max(10).describe("how often it is picked next to its neighbours"),
  plants: z.number().min(0).max(1).describe("chance that it carries plants"),
};
const module = (description: string) => ({ props: z.object(share), description });
export const parts = {
  Window: module("boarded bay with one framed window and a small planter box"),
  Doors: module("tall glazed doors behind a deep planter"),
  Loggia: module("deep timber frame with a sheltered seat inside, plants hang from its top"),
  Balcony: module("balcony of solid planks with a full bed of plants along its edge"),
  BowWindow: module("glazed box that steps out over the street under its own little roof"),
  Louvre: module("fixed wooden sun blades in front of glass"),
  GreenWall: module("climbers on a wooden trellis, from floor to floor"),
  Boards: module("plain boards with one small window, a quiet bay"),
  Shopfront: module(
    "shop window with a wooden base, small panes on top, a cloth awning and goods on show; ground row only",
  ),
  Entrance: module("front door under a small roof with a lantern; ground row only"),
  Arcade: module("covered walk behind two posts and a curved brace; ground row only"),
  Arch: module("round timber arch on a stone foot with a covered walk behind it; ground row only"),
  Mural: module("plastered bay painted by neighbours, with a small window"),
  Seat: module("window with a wide bench below it and a planter at its side; ground row only"),
} as const;
export type PartName = keyof typeof parts;
export const schema = defineSchema((s) => ({
  spec: s.object({
    root: s.string(),
    elements: s.record(
      s.object({
        type: s.ref("catalog.components"),
        props: s.propsOf("catalog.components"),
        children: s.array(s.string()),
      }),
    ),
  }),
  catalog: s.object({ components: s.map({ props: s.zod(), description: s.string() }) }),
}));
const catalog = defineCatalog(schema, {
  components: {
    House: {
      props: z.object({
        name: z.string(),
        bay: z
          .tuple([z.number().min(2.6).max(4.5), z.number().min(2.8).max(5)])
          .describe("narrowest and widest bay in metres"),
        timber: z.enum(timbers),
        cloth: z.enum(cloths),
        eave: z.number().min(0.2).max(1.4).describe("how far the roof reaches out, metres"),
      }),
      description: "a whole building; its children are Rows from the ground up",
    },
    Row: {
      props: z.object({
        floors: z.enum(["ground", "middle", "top"]),
        rhythm: z
          .enum(["repeat", "alternate", "scatter"])
          .describe("repeat: same part in a column; alternate: parts take turns; scatter: picked by weight"),
      }),
      description: "a band of floors; its children are the bays to pick from",
    },
    ...parts,
  },
});
export interface Pick {
  part: PartName;
  weight: number;
  plants: number;
}
export interface Row {
  rhythm: "repeat" | "alternate" | "scatter";
  picks: Pick[];
}
export interface Style {
  name: string;
  bay: [number, number];
  timber: number;
  cloth: number;
  eave: number;
  rows: Record<"ground" | "middle" | "top", Row>;
}
interface Element {
  type: string;
  props: Record<string, unknown>;
  children: string[];
}
export const read = (raw: unknown): Style => {
  const told = catalog.validate(raw);
  if (!told.success) throw new Error(`style does not fit the catalog: ${told.error?.message ?? "unknown"}`);
  const { root, elements } = raw as { root: string; elements: Record<string, Element> },
    house = elements[root].props,
    rows: Partial<Style["rows"]> = {};
  for (const id of elements[root].children) {
    const row = elements[id];
    rows[row.props.floors as "ground"] = {
      rhythm: row.props.rhythm as Row["rhythm"],
      picks: row.children.map((k) => ({
        part: elements[k].type as PartName,
        weight: elements[k].props.weight as number,
        plants: elements[k].props.plants as number,
      })),
    };
  }
  if (!rows.ground || !rows.middle) throw new Error("a style needs a ground row and a middle row");
  return {
    name: house.name as string,
    bay: house.bay as [number, number],
    timber: timbers.indexOf(house.timber as "larch"),
    cloth: cloths.indexOf(house.cloth as "ochre"),
    eave: house.eave as number,
    rows: { ground: rows.ground, middle: rows.middle, top: rows.top ?? rows.middle },
  };
};
