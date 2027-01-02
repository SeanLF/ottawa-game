import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parseSync, Visitor } from "oxc-parser";
import rows from "./lies.json" with { type: "json" };
import { iceForms, openIce, rinkFrost } from "./surfaces.ts";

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
  "src/life/events/index.ts": 1,
  "src/place/buildings/landmarks/chimney-steam.ts": 1,
  "src/place/street/props/flames.ts": 1,
  "src/place/nature/winter/warm-air-vents.ts": 1,
};

const sharedWeather = /\/(?:drawing\/shader-nodes\/(?:weather-shader|season-visibility)|contracts\/surfaces)\.ts$/;
const rawSnow = /^(?:(?:now|world)\.snow|(?:[\w]+\.)*(?:season|uSeason)\.x)$/;
const cpuSnow = /^(?:[\w]+\.)*uSeason\.value\.x$/;
const rawSeasonInShader = /\buSeason\.x\b/g;
const snowReads = (file: string, code: string): number => {
  const { program, errors } = parseSync(file, code),
    imports = new Set<string>(),
    shared = new Set<string>(),
    reads = new Set<string>(),
    span = ({ start, end }: { start: number; end: number }) => `${start}:${end}`,
    text = ({ start, end }: { start: number; end: number }) =>
      code
        .slice(start, end)
        .replace(/\s/g, "")
        .replace(/\[["'](\w+)["']\]/g, ".$1");
  assert.deepEqual(errors, [], file);
  new Visitor({
    ImportDeclaration({ source, specifiers }) {
      if (sharedWeather.test(source.value)) for (const { local } of specifiers) imports.add(local.name);
    },
    CallExpression({ callee, arguments: args }) {
      if (callee.type === "Identifier" && imports.has(callee.name)) {
        for (const arg of args) shared.add(span(arg));
      }
      if (callee.type === "MemberExpression" && /\.(?:lerp|mix)$/.test(text(callee))) {
        for (const arg of args) if (cpuSnow.test(text(arg))) reads.add(span(arg));
      }
    },
    MemberExpression(node) {
      if (rawSnow.test(text(node))) reads.add(span(node));
    },
    VariableDeclarator({ id, init }) {
      if (id.type !== "ObjectPattern" || init?.type !== "Identifier" || !/^(?:now|world)$/.test(init.name)) return;
      for (const p of id.properties) {
        if (p.type === "Property" && /^(?:snow|["']snow["'])$/.test(text(p.key))) reads.add(span(p));
      }
    },
    AssignmentExpression({ left }) {
      if (left.type === "MemberExpression" && text(left) === "now.snow.value") shared.add(span(left.object));
    },
    BinaryExpression({ left, operator, right }) {
      if (operator === "===" && /\.season$/.test(text(left)) && /^["']winter["']$/.test(text(right))) {
        reads.add(span(left));
      }
    },
    TemplateElement(node) {
      for (const match of node.value.raw.matchAll(rawSeasonInShader)) {
        reads.add(`shader:${node.start + match.index}`);
      }
    },
  }).visit(program);
  for (const start of shared) reads.delete(start);
  return reads.size;
};

test("new shaders get their snow from the shared blocks", () => {
  const offenders: Record<string, number> = {};
  for (const file of globSync("src/**/*.{ts,tsx}", {
    exclude: ["src/base/drawing/shader-nodes/**", "src/**/*.test.ts"],
  })) {
    const code = readFileSync(file, "utf8");
    if (
      !/three\/tsl|[Vv]ertexShader|[Ff]ragmentShader|ShaderChunk|ShaderMaterial|ShaderLib|onBeforeRender|(?:color|roughness|normal|opacity)Node/.test(
        code,
      )
    )
      continue;
    if (!/\bsnow\b|\bseason\b|\buSeason\b/.test(code)) continue;
    const reads = snowReads(file, code);
    if (reads > (privateSnow[file] ?? 0)) offenders[file] = reads;
  }
  assert.deepEqual(offenders, {});
});

test("shared ice thresholds cover frost and full skating", () => {
  assert.equal(rinkFrost("early"), 0.6);
  assert.equal(rinkFrost("late"), 0.9);
  assert.equal(iceForms(0.599), false);
  assert.equal(iceForms(0.6), true);
  assert.equal(openIce(0.899), false);
  assert.equal(openIce(0.9), true);
});

test("the snow guard catches raw weather hidden in a binding or a material expression", () => {
  const own = 'import { snowCover } from "../drawing/shader-nodes/weather-shader.ts";';
  assert.equal(snowReads("sample.ts", own + 'const a = snowCover("bench", season.x);'), 0);
  assert.equal(snowReads("sample.ts", own + 'const a = snowCover("bench", season.x.mul(0.5));'), 1);
  assert.equal(snowReads("sample.ts", "const { snow: depth } = world; paint.colorNode = bare.mul(depth);"), 1);
  assert.equal(
    snowReads("sample.ts", 'const winter = uniform(0).onRenderUpdate(() => climate().season === "winter");'),
    1,
  );
});
