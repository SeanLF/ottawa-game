import kindsTable from "../../../builder/kinds-table.json" with { type: "json" };
import looks from "../../base/contracts/material-looks.json" with { type: "json" };
import rows from "../../place/buildings/houses/rows.json" with { type: "json" };
import airport from "../../place/buildings/interiors/halls/airport.json" with { type: "json" };
import type { Role } from "../../place/buildings/interiors/surface-rows.ts";
import chain from "../../place/buildings/nordic/generator/data/chain.json" with { type: "json" };
import slots from "../../place/buildings/nordic/generator/data/slots.json" with { type: "json" };

type Face = { wall?: { made?: string; tone?: string }; frame?: string; ground?: { units?: { tone?: string }[] } };
type HouseRow = { faces?: Face[] };
type KindFamily = { rows?: { tints?: (string | string[])[] }[] };
const HOUSES = rows as unknown as HouseRow[],
  SLOTS = slots as Record<string, { plain?: string }>,
  KINDS = kindsTable as unknown as { families?: Record<string, KindFamily> },
  PAINTS = chain.paints as { strong: string[] },
  AIRPORT = airport.looks as unknown as Record<string, Record<string, string>>,
  TABLE = looks as Record<string, { kind: string; coat?: string }>,
  GREY = "#808080";
const faceTones = (made: string): string[] =>
  HOUSES.flatMap((row) => row.faces ?? [])
    .map((face) => face.wall)
    .filter((wall): wall is { made: string; tone: string } => Boolean(wall && wall.made === made && wall.tone))
    .map((wall) => wall.tone);
const firstWindow = (): string | undefined =>
  HOUSES.flatMap((row) => row.faces ?? [])
    .flatMap((face) => face.ground?.units ?? [])
    .map((unit) => unit.tone)
    .find((tone) => Boolean(tone));
const firstFrame = (): string | undefined =>
  HOUSES.flatMap((row) => row.faces ?? [])
    .map((face) => face.frame)
    .find((tone) => Boolean(tone));
const COAT_MADE: Record<string, string> = {
  brick: "brick",
  render: "plaster",
  boards: "boards",
  ashlar: "stone",
  rubble: "stone",
  slate: "stone",
  seam: "metal",
};
const SLOT_OF: Record<string, string> = {
  brick: "brick_red",
  ashlar: "limestone_ashlar",
  rubble: "limestone_rubble",
  render: "stucco",
  boards: "clapboard",
  slate: "slate",
  seam: "metal_seam",
};
const houseColour = (coat: string): string | null => {
  const made = COAT_MADE[coat];
  if (made) return faceTones(made)[0] ?? SLOTS[SLOT_OF[coat]]?.plain ?? null;
  if (coat === "paint") return PAINTS.strong[0] ?? null;
  if (coat === "glass" || coat === "lit" || coat === "shop") return firstWindow() ?? firstFrame() ?? null;
  if (coat === "glow") return AIRPORT.today?.lamp ?? null;
  return null;
};
const furnitureColour = (): string | null =>
  Object.values(KINDS.families ?? {})
    .flatMap((family) => family.rows ?? [])
    .flatMap((row) => row.tints ?? [])
    .map((tint) => (Array.isArray(tint) ? tint[0] : tint))
    .find((tone) => Boolean(tone)) ?? null;
const ROLE_LOOK: Partial<Record<Role, string>> = {
  stone: "stone",
  vault: "vault",
  trim: "trim",
  marble: "floor",
  carpet: "carpet",
  wood: "wood",
  metal: "metal",
  cloth: "cloth",
  moss: "moss",
  ruby: "ruby",
  glow: "lamp",
};
export const insideLook = (): typeof airport.looks.today => airport.looks.today;
const rowColour = (key: string): string | null => {
  const row = TABLE[key];
  if (!row) return null;
  if (row.kind === "house" && row.coat) return houseColour(row.coat);
  if (row.kind === "piece" || row.kind === "masonry") return faceTones("brick")[0] ?? faceTones("stone")[0] ?? null;
  if (row.kind === "thing") return furnitureColour();
  if (row.kind === "placed") return faceTones("plaster")[0] ?? faceTones("boards")[0] ?? null;
  return null;
};
export const colourOf = (key: string, role?: Role): { colour: string; missing: boolean } => {
  if (role) {
    const field = ROLE_LOOK[role],
      colour = field ? AIRPORT.today?.[field] : undefined;
    return colour ? { colour, missing: false } : { colour: GREY, missing: true };
  }
  const colour = rowColour(key);
  const missing = colour === null && ["house", "piece", "masonry", "thing", "placed"].includes(TABLE[key]?.kind ?? "");
  return { colour: colour ?? GREY, missing };
};
export const takesColour = (kind: string): boolean =>
  ["house", "piece", "masonry", "thing", "placed", "glow"].includes(kind);
