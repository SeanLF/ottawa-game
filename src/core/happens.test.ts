import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { WHAT, type What } from "./happens.ts";

const KNOWN = new Set(["canal", "cyber-roof", "heads", "old-river", "roof", "wet"]);
const DIR = new URL("../feats/", import.meta.url);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const known = (name: string): name is What => Object.hasOwn(WHAT, name);
const allows = (name: What, kind: string): boolean => {
  const kinds: readonly string[] | null = WHAT[name].kinds;
  return kinds === null || kinds.some((one) => one === kind);
};
const rows = (): Record<string, unknown>[] => {
  const found: Record<string, unknown>[] = [];
  for (const file of readdirSync(DIR).filter((name) => name.endsWith(".json"))) {
    const data: unknown = JSON.parse(readFileSync(new URL(file, DIR), "utf8"));
    if (!Array.isArray(data)) continue;
    for (const row of data) if (isRecord(row) && isRecord(row.when)) found.push(row);
  }
  return found;
};

test("every event and kind the feats json names exists in WHAT", () => {
  const missing: { id: string; says: string }[] = [];
  for (const row of rows()) {
    const id = typeof row.id === "string" ? row.id : "?";
    const when = row.when;
    if (!isRecord(when)) continue;
    if ("event" in when) {
      if (typeof when.event !== "string" || !known(when.event))
        missing.push({ id, says: `event ${String(when.event)}` });
      else if (Array.isArray(when.kinds))
        for (const kind of when.kinds)
          if (typeof kind !== "string" || !allows(when.event, kind))
            missing.push({ id, says: `${when.event} ${String(kind)}` });
    }
    if (Array.isArray(when.unless))
      for (const name of when.unless)
        if (typeof name !== "string" || !known(name)) missing.push({ id, says: `unless ${String(name)}` });
  }
  assert.deepEqual(
    missing.filter(({ id }) => !KNOWN.has(id)),
    [],
  );
});
