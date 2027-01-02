import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { type ESTree, parseSync } from "vite";
import { family, familyPrefixes, materialLook } from "../../base/contracts/material-looks.ts";

const sources = globSync(["src/**/*.ts", "src/**/*.tsx"], {
    exclude: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  }),
  texts = new Map(sources.map((file) => [file, readFileSync(file, "utf8")])),
  read = (file: string): string => texts.get(file) as string;

test("no material uses the old shader hooks, because WebGPU ignores them", () => {
  const found = sources.flatMap((file) => {
    const text = read(file);
    return [...text.matchAll(/onBeforeCompile|ShaderMaterial|\bpatch\(/g)].map((m) => `${file}: ${m[0]}`);
  });
  assert.deepEqual(found, []);
});

test("no material asks for alpha to coverage, because rooms draw one sample and its half values let the street shine through hair", () => {
  const found = sources.filter((file) => file.endsWith(".ts") && read(file).includes("alphaToCoverage"));
  assert.deepEqual(found, []);
});

test("no shader text remains outside tests and the WebGL bake pages", () => {
  const bake = new Set([
    "src/place/nature/plants/bake.ts",
    "src/place/nature/plants/bake-ground-cover.ts",
    "src/place/nature/plants/goods-models/look.ts",
    "src/life/people/model-viewer.ts",
  ]);
  const found = sources
    .filter((file) => !bake.has(file))
    .flatMap((file) => {
      const text = read(file);
      return [...text.matchAll(/ShaderChunk|ShaderLib|gl_FragColor/g)].map((m) => `${file}: ${m[0]}`);
    });
  assert.deepEqual(found, []);
});

type Any = ESTree.Node & Record<string, unknown>;
const isNode = (v: unknown): v is Any => typeof v === "object" && v !== null && "type" in v;
const under = (node: Any, out: Any[] = []): Any[] => {
  out.push(node);
  for (const value of Object.values(node))
    if (Array.isArray(value)) {
      for (const one of value) if (isNode(one)) under(one, out);
    } else if (isNode(value)) under(value, out);
  return out;
};
const nodesIn = (file: string, code: string): Any[] => under(parseSync(file, code).program as unknown as Any);
const calleeOf = (node: Any): string => {
  if (!isNode(node.callee)) return "";
  const callee = node.callee;
  return String(callee.name ?? (isNode(callee.property) ? callee.property.name : ""));
};
const nameOf = (node: unknown): string => {
  if (!isNode(node)) return "";
  if (node.type === "Literal") return String(node.value);
  if (node.type === "TemplateLiteral")
    return (node.quasis as { value: { cooked: string } }[]).map((q) => q.value.cooked).join("*");
  if (node.type === "CallExpression" && calleeOf(node) === "identified")
    return nameOf((node.arguments as unknown[])[0]);
  if (node.type === "CallExpression" && calleeOf(node) === "family") {
    const [group, variant] = (node.arguments as unknown[]).map(nameOf);
    if (group && variant) return family(group as Parameters<typeof family>[0], variant as Parameters<typeof family>[1]);
  }
  return "";
};
const HELPERS = ["named", "keyed", "identified", "family"];
const lookImports = (nodes: Any[]): Map<string, string> =>
  new Map(
    nodes
      .filter(
        (n) =>
          n.type === "ImportDeclaration" &&
          /\/(material-looks|shader-nodes\/material-names)\.ts$/.test(nameOf(n.source)),
      )
      .flatMap((n) =>
        (n.specifiers as Any[]).flatMap((s) => {
          const local = String(isNode(s.local) ? s.local.name : ""),
            imported = String(isNode(s.imported) ? s.imported.name : local);
          return local ? [[local, imported] as const] : [];
        }),
      ),
  );
const rawNameOf = (call: Any): unknown => {
  const args = call.arguments as unknown[],
    callee = calleeOf(call);
  if (call.type === "CallExpression" && callee === "patch") return args[1];
  if (call.type !== "NewExpression") return;
  if (callee === "Surface") return args[0];
  const [options] = args;
  if (!callee.endsWith("Material") || !isNode(options) || options.type !== "ObjectExpression") return;
  return (options.properties as Any[]).find((p) => isNode(p.key) && (p.key.name ?? p.key.value) === "name")?.value;
};
const materialVariables = (nodes: Any[]): Set<string> =>
  new Set(
    nodes.flatMap((n) => {
      if (n.type !== "VariableDeclarator" || !isNode(n.id) || n.id.type !== "Identifier") return [];
      const init = n.init,
        callee = isNode(init) ? calleeOf(init) : "",
        made =
          isNode(init) &&
          ((init.type === "NewExpression" && (callee.endsWith("Material") || callee === "Surface")) ||
            (init.type === "CallExpression" && ["patch", "named", "keyed"].includes(callee)));
      return made ? [String(n.id.name)] : [];
    }),
  );
const assignedName = (node: Any, materialVars: Set<string>): string => {
  if (node.type !== "AssignmentExpression" || node.operator !== "=") return "";
  const left = node.left,
    right = node.right;
  if (!isNode(left) || left.type !== "MemberExpression" || !isNode(left.property)) return "";
  if (String(left.property.name ?? left.property.value) !== "name") return "";
  const object = left.object,
    mine =
      isNode(object) &&
      ((object.type === "Identifier" && materialVars.has(String(object.name))) ||
        (object.type === "MemberExpression" &&
          isNode(object.property) &&
          String(object.property.name ?? object.property.value) === "material"));
  if (!mine) return "";
  return isNode(right) && right.type !== "CallExpression" ? nameOf(right) : "";
};
const inFamily = (name: string): boolean =>
  Object.values(familyPrefixes).some(
    (prefix) => name.startsWith(prefix) || (prefix.endsWith(" ") && name.startsWith(prefix.trimEnd())),
  );
const invalidLooks = (file: string, code: string): string[] => {
  const nodes = nodesIn(file, code),
    labels = lookImports(nodes),
    materialVars = materialVariables(nodes);
  return nodes.flatMap((n) => {
    const callee = calleeOf(n),
      helper = labels.get(callee);
    if (n.type === "CallExpression" && helper && HELPERS.includes(helper)) {
      const name = helper === "family" ? nameOf(n) : nameOf((n.arguments as unknown[])[0]);
      return name && !materialLook(name) ? [`unknown material look: ${name}`] : [];
    }
    const raw = rawNameOf(n),
      name =
        n.type === "AssignmentExpression"
          ? assignedName(n, materialVars)
          : isNode(raw) && raw.type !== "CallExpression"
            ? nameOf(raw)
            : "";
    return name && (materialLook(name) || inFamily(name)) ? [`undeclared material look: ${name}`] : [];
  });
};

test("shared material names in src use the material look contract", () => {
  const invalid = sources.flatMap((file) => invalidLooks(file, read(file)).map((problem) => `${file}: ${problem}`));
  assert.deepEqual(invalid, []);
});

test("the material look scan catches an unknown declaration and a raw shared name", () => {
  const code = `import { named } from "../../base/drawing/shader-nodes/material-names.ts";
    named("shwa", new THREE.MeshStandardMaterial({ name: "shore" }));
    new THREE.MeshStandardMaterial({ name: "paving unknown" });
    new THREE.MeshStandardMaterial({ name: "shrub-foo" });
    const material = new THREE.MeshStandardMaterial();
    material.name = "water";`;
  assert.deepEqual(invalidLooks("a.ts", code), [
    "unknown material look: shwa",
    "undeclared material look: shore",
    "undeclared material look: paving unknown",
    "undeclared material look: shrub-foo",
    "undeclared material look: water",
  ]);
});
