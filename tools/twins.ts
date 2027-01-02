import { parseSync } from "oxc-parser";

export type Place = { file: string; name: string; line: number; size: number };
const SMALLEST = 140,
  LEFT_OUT = new Set(["start", "end", "raw", "typeAnnotation", "returnType", "typeParameters", "typeArguments"]);

type Parent = { type?: string; computed?: boolean };
const keepsName = (parent: Parent | undefined, field: string | undefined): boolean =>
  (field === "property" && parent?.type === "MemberExpression" && !parent.computed) ||
  (field === "key" && parent?.type === "Property" && !parent.computed);

const shapeOf = (root: unknown): string => {
  const names = new Map<string, number>();
  const identifier = (name: string, parent?: Parent, field?: string): string => {
    if (keepsName(parent, field)) return `@${name}`;
    if (!names.has(name)) names.set(name, names.size);
    return `$${names.get(name)}`;
  };
  const shape = (node: unknown, parent?: Parent, field?: string): string => {
    if (Array.isArray(node)) return `[${node.map((one) => shape(one)).join()}]`;
    if (!node || typeof node !== "object") return String(node);
    const { type, name } = node as { type?: string; name?: string };
    if (type?.startsWith("TS")) return "";
    if (type === "Identifier" && name) return identifier(name, parent, field);
    return `{${Object.entries(node)
      .filter(([key]) => !LEFT_OUT.has(key))
      .map(([key, value]) => `${key}:${shape(value, node as Parent, key)}`)
      .join()}}`;
  };
  return shape(root);
};

type Node = { type?: string; id?: { name?: string }; start: number; end: number };

export const functionsOf = (
  file: string,
  text: string,
  body: readonly unknown[] = parseSync(file, text).program.body,
): [shape: string, place: Place][] => {
  const found: [string, Place][] = [];
  const ownName = (node: Node, name: string): string =>
    node.type === "VariableDeclarator" ? (node.id?.name ?? name) : name;
  const collect = (node: Node, name: string): void => {
    if (node.type && /Function/.test(node.type) && node.end - node.start >= SMALLEST)
      found.push([
        shapeOf(node),
        { file, name, line: text.slice(0, node.start).split("\n").length, size: node.end - node.start },
      ]);
  };
  const walk = (node: unknown, name: string): void => {
    if (Array.isArray(node)) {
      for (const one of node) walk(one, name);
      return;
    }
    if (!node || typeof node !== "object") return;
    const typed = node as Node,
      own = ownName(typed, name);
    collect(typed, own);
    for (const value of Object.values(node)) walk(value, own);
  };
  walk(body, "");
  return found;
};
