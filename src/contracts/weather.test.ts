import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parseSync, Visitor } from "oxc-parser";
import rows from "./lies.json" with { type: "json" };

test("each surface weather kind declares snow, wetting, freezing, clearing and grip", () => {
  for (const kind of ["road", "lane", "walk", "square", "lawn", "thing", "none", "far-roof", "ice", "frost"]) {
    assert.ok(Object.hasOwn(rows, kind), kind);
  }
  for (const [kind, row] of Object.entries(rows)) {
    for (const field of ["snow", "source", "wet", "freeze", "swept", "wheels", "feet"]) {
      assert.ok(Object.hasOwn(row, field), `${kind}.${field}`);
    }
  }
});

const privateSnow: Record<string, number> = {
  "src/events/index.ts": 1,
  "src/parts/vapour.ts": 1,
  "src/placed/fire.ts": 1,
  "src/water/comfort.ts": 1,
  "src/winter/season.ts": 4,
  "src/winter/warmth.ts": 1,
};

const sharedWeather = /\/(?:draw\/blocks\/(?:weather|shown)|contracts\/surfaces)\.ts$/;
const rawSnow = /^(?:(?:now|world)\.snow|(?:[\w]+\.)*(?:season|uSeason)\.x)$/;
const cpuSnow = /^(?:[\w]+\.)*uSeason\.value\.x$/;
const rawSeasonInShader = /\buSeason\.x\b/g;
const snowReads = (file: string, code: string): number => {
  const { program, errors } = parseSync(file, code),
    imports = new Set<string>(),
    shared = new Set<number>(),
    reads = new Set<number>(),
    text = ({ start, end }: { start: number; end: number }) => code.slice(start, end).replace(/\s/g, "");
  assert.deepEqual(errors, [], file);
  new Visitor({
    ImportDeclaration({ source, specifiers }) {
      if (sharedWeather.test(source.value)) for (const { local } of specifiers) imports.add(local.name);
    },
    CallExpression({ callee, arguments: args }) {
      if (callee.type === "Identifier" && imports.has(callee.name)) {
        for (const arg of args) shared.add(arg.start);
      }
      if (callee.type === "MemberExpression" && /\.(?:lerp|mix)$/.test(text(callee))) {
        for (const arg of args) if (cpuSnow.test(text(arg))) reads.add(arg.start);
      }
    },
    MemberExpression(node) {
      if (rawSnow.test(text(node))) reads.add(node.start);
    },
    AssignmentExpression({ left }) {
      if (text(left) === "now.snow.value") shared.add(left.start);
    },
    TemplateElement(node) {
      for (const match of node.value.raw.matchAll(rawSeasonInShader)) reads.add(node.start + match.index);
    },
  }).visit(program);
  for (const start of shared) reads.delete(start);
  return reads.size;
};

test("new shaders get their snow from the shared blocks", () => {
  const offenders: Record<string, number> = {};
  for (const file of globSync("src/**/*.{ts,tsx}", { exclude: ["src/draw/blocks/**", "src/**/*.test.ts"] })) {
    const code = readFileSync(file, "utf8");
    if (!/three\/tsl|[Vv]ertexShader|[Ff]ragmentShader|onBeforeRender/.test(code)) continue;
    if (!/\bsnow\b|\bseason\b|\buSeason\b/.test(code)) continue;
    const reads = snowReads(file, code);
    if (reads > (privateSnow[file] ?? 0)) offenders[file] = reads;
  }
  assert.deepEqual(offenders, {});
});
