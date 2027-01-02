import { levelsOf, type Mark } from "../src/place/buildings/building-models/landmark-marks.ts";

const WORD = /[A-Za-z0-9_]+(?:[-.][A-Za-z0-9_]+)*/g,
  LEVEL = /(?:-coat)?-(?:close|near|mid|far)$/,
  PERSON = /^(?:Fem|M)ale_(?:Adult|Child)_\d\d(?:-|$)/,
  WHO = /-(?:Fem|M)ale_\w+(?:-\d+)?(?:-(?:face|hair|body))?$/,
  SORT = /-(?:(?:Fem|M)ale_(?:Adult|Child)|\d|long|short|finger|fast|pistol|rifle|sawn|shotgun)$/,
  FIRST = /^(?:placed|prop|helmet|said(?:-fr)?)-/;
export const namesIn = (text: string): string[] => text.match(WORD) ?? [];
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
export const shapesIn = (code: string): RegExp[] =>
  [...code.matchAll(ADDRESS)].flatMap(([, address]) => {
    const parts = address.replace(/\?.*$/, "").split(HOLE),
      name = parts.join("|").split("/").pop() ?? "";
    return parts.length > 1 && FIXED.test(name.replace(COMMON, ""))
      ? [new RegExp(`^${parts.map((p) => p.replace(/[.*+?^$()[\]\\{}|]/g, "\\$&")).join("[\\w.-]+")}$`)]
      : [];
  });
type Entry = readonly number[];
export const piecesOf = (index: { wide: Entry[]; near: Entry[] }): Set<string> =>
  new Set(
    (["wide", "near"] as const).flatMap((kind) =>
      index[kind].map((e) => `${kind}_${e[0]}_${e[1]}${e[11] ? `-${e[11]}` : ""}.bin`),
    ),
  );
export type Listed = Pick<Mark, "file" | "levels" | "mid" | "flock">;
export const absent = (rows: readonly Listed[], has: (file: string) => boolean): string[] =>
  rows.flatMap((row) => levelsOf(row).map((level) => `${row.file}-${level}.glb`)).filter((file) => !has(file));
