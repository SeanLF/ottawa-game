import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { float, uniform, vec3 } from "three/tsl";
import { MathNode, type Node, Texture, TextureLoader, TextureNode } from "three/webgpu";
import { cleared } from "../nature/winter/cleared-roads.ts";
import type { Stuff } from "./light.ts";
import { cityWall, openings, partWall } from "./openings.ts";
import window from "./window.json" with { type: "json" };
import { raisedNormal } from "./window.ts";

test("a recessed pane has a finite reach and its head and one jamb are darker", () => {
  const {
    recess,
    reach,
    revealShade: { head, sill, left, right },
  } = window;
  assert.ok(0 < recess && recess < reach && reach < 0.5);
  assert.ok(0 < head && head < sill && sill < 1);
  assert.ok(0 < left && left < right && right < 1);
});

test("a sash has its own frame and rail, and both depths sit behind the wall", () => {
  const { sash, recess, stone } = window;
  assert.ok(sash.muntin < sash.rail && sash.rail < sash.frame);
  assert.ok(sash.rail < sash.meeting && sash.meeting < 1 - sash.rail);
  assert.ok(0 < sash.upperRise && sash.upperRise < recess);
  assert.ok(0 < stone.projection && stone.projection < stone.sill && stone.projection < stone.lintel);
});

test("room choices leave some panes uncovered and most lights off by day", () => {
  const { room } = window;
  assert.ok(room.blindChance > 0 && room.curtainChance > 0 && room.blindChance + room.curtainChance < 1);
  assert.ok(room.dropMin > 0 && room.dropRange > 0 && room.dropMin + room.dropRange < 1);
  assert.ok(room.dayChance > 0 && room.dayChance < 0.5);
  assert.ok(room.coverTransmission > 0 && room.coverTransmission < 1);
});

test("pane coverage and room lights use the pixel footprint, and stone uses height gradients", () => {
  const { footprint } = window;
  assert.ok(footprint.thinStart < footprint.thinEnd);
  assert.ok(footprint.roomStart < footprint.roomEnd && footprint.roomEnd < footprint.bayEnd);
  assert.ok(footprint.bayStart < footprint.bayEnd);
  const { pane, lit } = openings(partWall());
  for (const root of [pane, lit]) {
    const axes = new Set<Node>();
    root.traverse((node) => {
      if (node instanceof MathNode && node.method === MathNode.FWIDTH) axes.add(node);
    });
    assert.equal(axes.size, 2);
  }
  const height = float(window.stone.projection),
    slope = new Set<string>();
  raisedNormal(height).traverse((node) => {
    if (node instanceof MathNode && node.aNode === height) slope.add(node.method);
  });
  assert.deepEqual(slope, new Set([MathNode.DFDX, MathNode.DFDY]));
});

test("the shared wall shader keeps its node and texture budgets", async (t) => {
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier.endsWith("?url"))
        return { url: "data:text/javascript,export default ''", format: "module", shortCircuit: true };
      try {
        return next(specifier, context);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ERR_MODULE_NOT_FOUND" || !specifier.startsWith(".")) throw error;
        return next(`${specifier}.ts`, context);
      }
    },
    load(url, context, next) {
      const result = next(url, url.endsWith(".json") ? { ...context, importAttributes: { type: "json" } } : context);
      if (!url.endsWith("/rendering/texture-sets.ts") && !url.endsWith("/rendering/light.ts")) return result;
      return {
        ...result,
        source: String(result.source).replaceAll(/import\.meta\.glob<string>\(.*\)/g, "{} as Record<string, string>"),
      };
    },
  });
  t.after(() => hooks.deregister());
  t.mock.method(TextureLoader.prototype, "load", () => new Texture());
  const globals = { location: new URL("https://example.test"), addEventListener: () => {} };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const { wallSkin } = await import("./city-materials.ts");
  const season = uniform(0),
    world = {
      noise: new Texture(),
      land: null,
      night: season,
      snow: season,
      wet: season,
      rain: season,
      ice: season,
      cleared,
    };
  const costs = [partWall(), cityWall(() => vec3(0))].map((from) => {
    const { colorNode, normalNode, roughnessNode, aoNode, metalnessNode, emissiveNode, maskNode } = wallSkin(
      world,
      from,
    ) as Stuff;
    const nodes = new Set<Node>();
    const visit = (root: Node): void => {
      if (nodes.has(root)) return;
      nodes.add(root);
      for (const child of root.getChildren()) visit(child);
    };
    for (const root of [colorNode, normalNode, roughnessNode, aoNode, metalnessNode, emissiveNode, maskNode]) {
      if (root) visit(root);
    }
    return { nodes: nodes.size, samples: [...nodes].filter((node) => node instanceof TextureNode).length };
  });
  t.diagnostic(JSON.stringify(costs));
  const baseline = [1780, 1858],
    current = [2043, 2158];
  for (const [i, cost] of costs.entries()) {
    assert.ok(cost.nodes <= current[i] && current[i] <= Math.floor((baseline[i] * 4) / 3));
    assert.equal(cost.samples, 47);
  }
});
