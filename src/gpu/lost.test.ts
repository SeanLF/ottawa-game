import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parseSync, type ESTree } from "vite";
import { kindOf } from "./kinds.ts";
import known from "./lost.json" with { type: "json" };

const INK = /^(color|emissivemap)_fragment$/;
type Any = ESTree.Node & Record<string, unknown>;
const isNode = (v: unknown): v is Any => typeof v === "object" && v !== null && "type" in v;
const under = (node: Any): Any[] => [
  node,
  ...Object.values(node)
    .flat()
    .filter(isNode)
    .flatMap((n) => under(n)),
];
const nameOf = (node: unknown): string => {
  if (!isNode(node)) return "";
  if (node.type === "Literal") return String(node.value);
  if (node.type === "TemplateLiteral")
    return (node.quasis as { value: { cooked: string } }[]).map((q) => q.value.cooked).join("*");
  return "";
};
const isInk = (n: Any): boolean =>
  n.type === "Property" && isNode(n.key) && INK.test(String(n.key.name ?? n.key.value));
export const lostIn = (file: string, code: string): string[] =>
  under(parseSync(file, code).program as unknown as Any)
    .filter((n) => n.type === "CallExpression" && isNode(n.callee) && n.callee.name === "patch")
    .flatMap((call) => {
      const [, name, ...rest] = call.arguments as unknown[],
        key = nameOf(name),
        inked = rest.filter(isNode).some((n) => under(n).some(isInk)),
        kind = kindOf({ key, type: "MeshStandardMaterial", has: (a) => a === "color" });
      return inked && (kind === "plain" || kind === "none") ? [key] : [];
    });

test("a colour in a private shader that WebGPU leaves out is found", () => {
  const code = 'patch(new M(), "coursed", "", "", "", { color_fragment: "diffuseColor.rgb *= wall;" });';
  assert.deepEqual(lostIn("a.ts", code), ["coursed"]);
  assert.deepEqual(lostIn("a.ts", code.replace("coursed", "coursed stone")), []);
});
test("no new thing loses its look on WebGPU: give it a Surface, or take its name off lost.json once it has one", () => {
  const lost = globSync("src/**/*.ts", { exclude: ["src/gpu/**", "src/**/*.test.ts"] }).flatMap((f) =>
    lostIn(f, readFileSync(f, "utf8")),
  );
  assert.deepEqual([...new Set(lost)].toSorted(), known);
});
