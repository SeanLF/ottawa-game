import assert from "node:assert/strict";
import { globSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseSync, Visitor } from "oxc-parser";
import { WHAT, type What } from "./game-events.ts";

const DIR = new URL("../../play/achievements/", import.meta.url);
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
  assert.deepEqual(missing, []);
});

const WITHOUT_SENDER = ["pelted"] satisfies What[];

test("every event in WHAT has a sender, except those still waiting for gameplay", () => {
  const src = fileURLToPath(new URL("../../", import.meta.url)),
    sent = new Set<string>();
  for (const path of globSync(["**/*.ts", "**/*.tsx"], {
    cwd: src,
    exclude: ["**/*.test.ts", "**/*.test.tsx", "**/*.d.ts"],
  })) {
    const file = new URL(path, new URL("../../", import.meta.url));
    const { program, errors } = parseSync(path, readFileSync(file, "utf8"));
    assert.deepEqual(errors, [], path);
    const visitor = new Visitor({
      CallExpression({ callee, arguments: [what] }) {
        if (callee.type !== "Identifier") return;
        if (callee.name !== "happen" && !(path === "play/achievements/event-detection.ts" && callee.name === "add"))
          return;
        const choices = what?.type === "ConditionalExpression" ? [what.consequent, what.alternate] : [what];
        for (const choice of choices)
          if (choice?.type === "Literal" && typeof choice.value === "string") sent.add(choice.value);
      },
    });
    visitor.visit(program);
  }
  assert.deepEqual(
    Object.keys(WHAT).filter((what) => !sent.has(what)),
    WITHOUT_SENDER,
  );
});
