import table from "./quiet.json" with { type: "json" };

const halls: Readonly<Record<string, boolean>> = table.halls,
  shops: Readonly<Record<string, boolean>> = table.shops;
/** Whether a weapon stays in his belt here: in a hall, a kind of shop or a room of quiet.json. A house that the table does not know is quiet. */
export const quiet = ({ hall, shop }: { hall?: string; shop?: string }, room = ""): boolean =>
  ((hall !== undefined ? halls[hall] : shop !== undefined ? shops[shop] : undefined) ?? true) ||
  table.rooms.includes(room);
