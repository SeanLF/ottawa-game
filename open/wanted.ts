const WORD = /[A-Za-z0-9_]+(?:[-.][A-Za-z0-9_]+)*/g,
  LEVEL = /(?:-coat)?-(?:close|near|mid|far)$/,
  PERSON = /^(?:Fem|M)ale_(?:Adult|Child)_\d\d(?:-|$)/,
  /** A part of somebody, such as his face: the page knows it by its edition, and puts the name of the body behind that. */ WHO =
    /-(?:Fem|M)ale_\w+(?:-\d+)?(?:-(?:face|hair|body))?$/,
  SORT = /-(?:(?:Fem|M)ale_(?:Adult|Child)|\d|long|short|finger|fast|pistol|rifle|sawn|shotgun)$/,
  FIRST = /^(?:placed|prop|helmet|said(?:-fr)?)-/;
/** Every name in a text: file names, and the fixed parts of names that the page puts together. */
export const namesIn = (text: string): string[] => text.match(WORD) ?? [];
/** The names under which the page may speak of a model: with and without its level, its body, its kind of gun and the like. */
export const callsOf = (file: string): string[] => {
  const name = file.split("/").pop() ?? file,
    stem = name.replace(/\.[a-z0-9]+$/, ""),
    bare = stem.replace(LEVEL, ""),
    look = bare.replace(PERSON, "") || bare,
    part = bare.replace(WHO, ""),
    base = look.replace(SORT, "");
  return [...new Set([name, stem, bare, look, base, part, part.replace(SORT, ""), bare.replace(FIRST, "")])];
};
const ADDRESS = /`(\/(?:models|sounds|trees|low|stone|pad)\/[^`]*)`/g,
  HOLE = /\$\{[^}]*\}/,
  FIXED = /[a-z]{2,}|\d/i,
  COMMON = /-(?:close|near|mid|far)\b|\.[a-z0-9]+(?:\?.*)?$/g;
/** The addresses that the page puts together from parts, as patterns: `/models/folk/${x}-gear.json` asks for every file that ends so. One without any fixed part of its own says nothing and is left out. */
export const shapesIn = (code: string): RegExp[] =>
  [...code.matchAll(ADDRESS)].flatMap(([, address]) => {
    const parts = address.replace(/\?.*$/, "").split(HOLE),
      name = parts.join("|").split("/").pop() ?? "";
    return parts.length > 1 && FIXED.test(name.replace(COMMON, ""))
      ? [new RegExp(`^${parts.map((p) => p.replace(/[.*+?^$()[\]\\{}|]/g, "\\$&")).join("[\\w.-]+")}$`)]
      : [];
  });
/** The pieces of the land round the city are named by the list that the page reads first. */
type Entry = readonly number[];
export const piecesOf = (index: { wide: Entry[]; near: Entry[] }): Set<string> =>
  new Set(
    (["wide", "near"] as const).flatMap((kind) =>
      index[kind].map((e) => `${kind}_${e[0]}_${e[1]}${e[11] ? `-${e[11]}` : ""}.bin`),
    ),
  );
