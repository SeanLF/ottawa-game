import table from "./weapon-free-rooms.json" with { type: "json" };

const halls: Readonly<Record<string, boolean>> = table.halls,
  shops: Readonly<Record<string, boolean>> = table.shops;
export const quiet = ({ hall, shop }: { hall?: string; shop?: string }, room = ""): boolean =>
  ((hall !== undefined ? halls[hall] : shop !== undefined ? shops[shop] : undefined) ?? true) ||
  table.rooms.includes(room);
