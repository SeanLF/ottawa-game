import { readFileSync, writeFileSync } from "node:fs";
import { expandKinds, itemKind } from "../src/design/item-kind.ts";

const inline = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(inline).join(", ")}]`;
  if (value !== null && typeof value === "object")
    return `{${Object.entries(value)
      .map(([key, item]) => `${JSON.stringify(key)}: ${inline(item)}`)
      .join(", ")}}`;
  return JSON.stringify(value) ?? "null";
};
const table = JSON.parse(readFileSync(new URL("../builder/kinds-table.json", import.meta.url), "utf8")),
  rows = expandKinds(table);
itemKind.loose().array().parse(rows);
writeFileSync(new URL("../builder/kinds.json", import.meta.url), `[\n${rows.map(inline).join(",\n")}\n]\n`);
