import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { type Node, parseSync, Visitor } from "oxc-parser";
import looks from "../contracts/material-looks.json" with { type: "json" };
import allowed from "./three-defaults.json" with { type: "json" };

type Kind = "culling" | "sides";
type Site = { kind: Kind; file: string; text: string };
const nameOf = (node: Node): string | undefined =>
  node.type === "Identifier"
    ? node.name
    : node.type === "Literal" && typeof node.value === "string"
      ? node.value
      : undefined;
const isCulling = (name?: string): boolean => name === "frustumCulled" || name === "perObjectFrustumCulled";
const isLiteral = (node: Node, value: true | false | 2): boolean => node.type === "Literal" && node.value === value;
const overrides = (file: string, source: string): Site[] => {
  const program = parseSync(file, source).program,
    sides = new Set(["DoubleSide"]),
    sites: Site[] = [];
  let importing = false;
  const found = (kind: Kind, at: number) => {
    const from = source.lastIndexOf("\n", at - 1) + 1,
      to = source.indexOf("\n", at),
      text = source.slice(from, to < 0 ? undefined : to).trim();
    sites.push({ kind, file, text });
  };
  new Visitor({
    ImportSpecifier({ imported, local }) {
      if (nameOf(imported) === "DoubleSide") sides.add(local.name);
    },
  }).visit(program);
  new Visitor({
    ImportDeclaration() {
      importing = true;
    },
    "ImportDeclaration:exit"() {
      importing = false;
    },
    Identifier(node) {
      if (!importing && sides.has(node.name)) found("sides", node.start);
    },
    MemberExpression(node) {
      if (node.computed && nameOf(node.property) === "DoubleSide") found("sides", node.property.start);
    },
    AssignmentExpression({ left, right }) {
      if (left.type !== "MemberExpression") return;
      const name = nameOf(left.property);
      if (isCulling(name) && !isLiteral(right, true)) found("culling", left.property.start);
      if (name === "side" && isLiteral(right, 2)) found("sides", left.property.start);
    },
    Property(node) {
      if (node.shorthand) return;
      const name = nameOf(node.key);
      if (isCulling(name) && !isLiteral(node.value, true)) found("culling", node.key.start);
      if (name === "side" && isLiteral(node.value, 2)) found("sides", node.key.start);
    },
    CallExpression({ callee, arguments: args }) {
      if (
        callee.type === "MemberExpression" &&
        nameOf(callee.property) === "setDoubleSided" &&
        args[0] &&
        !isLiteral(args[0], false)
      )
        found("sides", callee.property.start);
    },
  }).visit(program);
  return sites;
};

const allSites = (): Site[] => [
  ...readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.[jt]sx?$/.test(file) && !/\.(?:test|gpu)\.[jt]sx?$/.test(file))
    .map((file) => `src/${file}`)
    .flatMap((file) => overrides(file, readFileSync(file, "utf8"))),
  ...Object.entries(looks).flatMap(([text, row]) =>
    "side" in row && row.side === "double"
      ? [{ kind: "sides" as const, file: "src/base/contracts/material-looks.json", text }]
      : [],
  ),
];

test("every Three.js culling and two-sided override has a reason", () => {
  const keyOf = ({ kind, file, text }: Site) => `${kind} ${file} ${text}`,
    catalogue: Record<Kind, Record<string, Record<string, readonly string[]>>> = allowed,
    expected = (["culling", "sides"] as const).flatMap((kind) =>
      Object.entries(catalogue[kind]).flatMap(([reason, files]) => {
        assert.ok(reason.trim(), "an exception needs a reason");
        return Object.entries(files).flatMap(([file, sites]) => sites.map((text) => keyOf({ kind, file, text })));
      }),
    );
  assert.deepEqual(allSites().map(keyOf).sort(), expected.sort());
});

test("the inventory catches computed properties, chained writes and imported side aliases", () => {
  const statements = [
    'import { DoubleSide as both } from "three";',
    'mesh["frustumCulled"] = other.frustumCulled = false;',
    "const skin = { side: both };",
    "mesh.frustumCulled = true;",
    "const material = { side: 2 };",
  ];
  assert.deepEqual(
    overrides("example.ts", statements.join("\n")).map(({ kind, text }) => [kind, text]),
    [
      ["culling", statements[1]],
      ["culling", statements[1]],
      ["sides", statements[2]],
      ["sides", statements[4]],
    ],
  );
});
