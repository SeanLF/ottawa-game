import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path/posix";
import { parseSync, Visitor } from "oxc-parser";
import { z } from "zod";
import { functionsOf, type Place } from "./twins.ts";

const LONG = 1200,
  SCRIPT = /[.](ts|tsx|js|mjs|cjs)$/,
  SOURCE = /[.](ts|tsx|js|mjs|cjs|py|sh|css)$/,
  PAGE = /^(src|open|functions|live)\//,
  TEST = /[.](test|gpu)[.]tsx?$/,
  KEPT = "tools/ratchet.json",
  PRIVATE = /^_[a-z]/;

const counts = z.strictObject({
  casts: z.number(),
  moduleLets: z.number(),
  swallowed: z.number(),
  jsonUnread: z.number(),
  decisions: z.number(),
  twins: z.number(),
  privates: z.number(),
  long: z.record(z.string(), z.number()),
});
export type Counts = z.infer<typeof counts>;
const SINGLE = ["casts", "moduleLets", "swallowed", "jsonUnread", "decisions", "twins", "privates"] as const,
  WIRING = "src/main.ts";

type Node = { start: number; end: number };
const checks = (object: { type: string }, name: string): boolean =>
  (name === "parse" || name === "safeParse") &&
  !["JSON", "Date"].includes("name" in object && typeof object.name === "string" ? object.name : "");
const isPrivate = ({ computed, key }: { computed: boolean; key: { type: string } }): boolean =>
  !computed && "name" in key && typeof key.name === "string" && PRIVATE.test(key.name);
const says = (node: unknown): boolean => {
  const body = node as { type: string; body?: unknown[]; name?: string; value?: unknown; operator?: string };
  if (body.type === "BlockStatement") return body.body?.length !== 0;
  if (body.type === "Identifier") return body.name !== "undefined";
  if (body.type === "Literal") return body.value !== null;
  return !(body.type === "UnaryExpression" && body.operator === "void");
};

export function countsIn(path: string, source: string, program = parseSync(path, source).program) {
  const found = { casts: 0, moduleLets: 0, swallowed: 0, decisions: 0, privates: 0, unread: [] as string[] },
    imported = new Map<string, string>(),
    checked: Node[] = [],
    names: (Node & { name: string })[] = [],
    json = (spec: unknown): string | null => {
      if (typeof spec !== "string" || !spec.endsWith(".json")) return null;
      if (spec.startsWith("@/")) return join("src", spec.slice(2));
      return spec.startsWith(".") ? join(dirname(path), spec) : null;
    };
  for (const statement of program.body) {
    const held = statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
    if (held?.type === "VariableDeclaration" && held.kind === "let") found.moduleLets += held.declarations.length;
  }
  const reaches = (one: Parameters<typeof isPrivate>[0]) => {
    if (isPrivate(one)) found.privates++;
  };
  const decides = () => {
    found.decisions++;
  };
  new Visitor({
    IfStatement: decides,
    ConditionalExpression: decides,
    LogicalExpression: decides,
    ForStatement: decides,
    ForOfStatement: decides,
    ForInStatement: decides,
    WhileStatement: decides,
    DoWhileStatement: decides,
    SwitchCase: decides,
    AssignmentExpression(node) {
      if (["&&=", "||=", "??="].includes(node.operator)) found.decisions++;
    },
    TSAsExpression(node) {
      let inner = node.expression;
      while (inner.type === "ParenthesizedExpression") inner = inner.expression;
      if (inner.type === "TSAsExpression" && inner.typeAnnotation.type === "TSUnknownKeyword") found.casts++;
    },
    CatchClause(node) {
      if (!node.body.body.length) found.swallowed++;
    },
    MemberExpression(node) {
      const { object, computed, property } = node,
        drawn =
          object.type === "MemberExpression" && "name" in object.property && object.property.name === "attributes";
      if (!drawn) reaches({ computed, key: property });
    },
    MethodDefinition: reaches,
    PropertyDefinition: reaches,
    TSPropertySignature: reaches,
    TSMethodSignature: reaches,
    ObjectPattern(node) {
      for (const one of node.properties) if (one.type === "Property") reaches(one);
    },
    CallExpression(node) {
      const { callee } = node;
      if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") return;
      const name = callee.property.name,
        [handler] = node.arguments;
      if (
        name === "catch" &&
        (handler?.type === "ArrowFunctionExpression" || handler?.type === "FunctionExpression") &&
        handler.body &&
        !says(handler.body)
      )
        found.swallowed++;
      if (checks(callee.object, name)) checked.push(...node.arguments);
    },
    Identifier(node) {
      names.push(node);
    },
    ImportDeclaration(node) {
      const file = json(node.source.value);
      if (file) for (const one of node.specifiers) imported.set(one.local.name, file);
    },
    ImportExpression(node) {
      const file = node.source.type === "Literal" ? json(node.source.value) : null;
      if (file) found.unread.push(file);
    },
  }).visit(program);
  for (const [name, file] of imported) {
    const read = names.some((n) => n.name === name && checked.some((c) => n.start >= c.start && n.end <= c.end));
    if (!read) found.unread.push(file);
  }
  return found;
}

export type TwinGroup = { shape: string; places: Place[] };

const linesIn = (source: string): number => source.split("\n").length - (source.endsWith("\n") ? 1 : 0);
const readsUnchecked = (path: string, unread: readonly string[]): readonly string[] =>
  PAGE.test(path) && !TEST.test(path) ? unread : [];
const inGame = (path: string): boolean => path.startsWith("src/") && !TEST.test(path);
const addTwinPlaces = (path: string, source: string, body: readonly unknown[], shapes: Map<string, Place[]>): void => {
  for (const [shape, place] of functionsOf(path, source, body)) {
    const places = shapes.get(shape);
    if (places) places.push(place);
    else shapes.set(shape, [place]);
  }
};

const twinGroupsOf = (shapes: Map<string, Place[]>): TwinGroup[] =>
  [...shapes.entries()]
    .map(([shape, places]) => ({ shape, places }))
    .filter(({ places }) => new Set(places.map((place) => place.file)).size > 1)
    .sort(
      (left, right) =>
        Math.max(...right.places.map((place) => place.size)) - Math.max(...left.places.map((place) => place.size)) ||
        left.places[0].file.localeCompare(right.places[0].file),
    );

function scan(files: Iterable<readonly [path: string, source: string]>): { counts: Counts; twins: TwinGroup[] } {
  const all: Counts = {
      casts: 0,
      moduleLets: 0,
      swallowed: 0,
      jsonUnread: 0,
      decisions: 0,
      twins: 0,
      privates: 0,
      long: {},
    },
    unread = new Set<string>(),
    shapes = new Map<string, Place[]>();
  for (const [path, source] of files) {
    const lines = linesIn(source);
    if (lines > LONG) all.long[path] = lines;
    if (!SCRIPT.test(path)) continue;
    const program = parseSync(path, source).program,
      found = countsIn(path, source, program);
    all.casts += found.casts;
    all.moduleLets += found.moduleLets;
    all.swallowed += found.swallowed;
    if (path === WIRING) all.decisions += found.decisions;
    for (const file of readsUnchecked(path, found.unread)) unread.add(file);
    if (!inGame(path)) continue;
    all.privates += found.privates;
    addTwinPlaces(path, source, program.body, shapes);
  }
  all.jsonUnread = unread.size;
  const twins = twinGroupsOf(shapes);
  all.twins = twins.length;
  return { counts: all, twins };
}

export function countAll(files: Iterable<readonly [path: string, source: string]>): Counts {
  return scan(files).counts;
}

export function twinsOf(files: Iterable<readonly [path: string, source: string]>): TwinGroup[] {
  return scan(files).twins;
}

export function judge(kept: Counts, now: Counts): { rose: string[]; fell: string[] } {
  const rose: string[] = [],
    fell: string[] = [],
    weigh = (name: string, most: number, is: number) => {
      if (is > most) rose.push(`${name}: ${is}, at most ${most}`);
      if (is < most) fell.push(`${name}: ${is}, lower it from ${most}`);
    };
  for (const name of SINGLE) weigh(name, kept[name], now[name]);
  for (const path of Object.keys({ ...kept.long, ...now.long }).sort()) {
    const most = kept.long[path],
      is = now.long[path];
    if (most === undefined) rose.push(`${path}: ${is} lines, at most ${LONG}`);
    else if (is === undefined) fell.push(`${path}: no longer over ${LONG} lines, remove it`);
    else weigh(`${path} lines`, most, is);
  }
  return { rose, fell };
}

export function shrunk(kept: Counts, now: Counts): Counts {
  const long = Object.entries(kept.long).flatMap(([path, most]) => {
    const is = now.long[path];
    return is === undefined ? [] : [[path, Math.min(most, is)] as const];
  });
  const next = { ...kept, long: Object.fromEntries(long) };
  for (const name of SINGLE) next[name] = Math.min(kept[name], now[name]);
  return next;
}

function* tracked(): Generator<[string, string]> {
  const listed = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" });
  for (const path of listed.split("\n"))
    if (SOURCE.test(path) && !path.startsWith("vendor/") && existsSync(path)) yield [path, readFileSync(path, "utf8")];
}

if (import.meta.main) {
  const kept = counts.parse(JSON.parse(readFileSync(KEPT, "utf8")));
  if (process.argv.includes("--twins")) {
    for (const { places } of twinsOf(tracked())) {
      const files = new Set(places.map((place) => place.file)).size,
        size = Math.max(...places.map((place) => place.size)),
        listed = [...places]
          .sort((left, right) => left.file.localeCompare(right.file) || left.line - right.line)
          .map((place) => `${place.file}:${place.line} ${place.name}`)
          .join(" | ");
      console.log(`${files}x ${size} ${listed}`);
    }
  } else {
    const now = countAll(tracked());
    if (process.argv.includes("--shrink")) writeFileSync(KEPT, `${JSON.stringify(shrunk(kept, now), null, 2)}\n`);
    else {
      const { rose, fell } = judge(kept, now);
      for (const line of rose) console.error(`rose  ${line}`);
      for (const line of fell) console.error(`fell  ${line}`);
      if (rose.length) console.error(`ratchet: a number in ${KEPT} may only fall; bring the code back under it`);
      if (fell.length) console.error("ratchet: lower the numbers with: node tools/ratchet.ts --shrink");
      if (rose.length + fell.length) process.exit(1);
    }
  }
}
