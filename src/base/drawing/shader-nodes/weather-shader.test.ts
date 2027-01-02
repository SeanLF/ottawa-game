import assert from "node:assert/strict";
import { test } from "node:test";
import { float, mix, uniform, vec3 } from "three/tsl";
import { type Node, Texture, TextureNode } from "three/webgpu";
import { cleared } from "../../../place/nature/winter/cleared-roads.ts";
import { rowOf } from "../../contracts/surfaces.ts";
import { lying, roofCover } from "./weather-shader.ts";

const count = (...outputs: Node[]) => {
  const nodes = new Set<Node>();
  for (const root of outputs) root.traverse((node) => nodes.add(node));
  return { nodes: nodes.size, samples: [...nodes].filter((node) => node instanceof TextureNode).length };
};

test("the road, far roof and person weather graphs stay within their existing budgets", (t) => {
  const season = uniform(0),
    world = {
      noise: new Texture(),
      land: null,
      night: uniform(0),
      snow: season,
      wet: uniform(0),
      rain: uniform(0),
      ice: uniform(0),
      cleared,
    },
    dry = { colour: vec3(0.3), rough: float(0.5), normal: vec3(0, 1, 0) },
    road = lying(world, { ...dry, as: "road" }),
    cover = roofCover(season),
    roof = count(mix(dry.colour, vec3(0.8), cover.tint), mix(float(0.95), float(0.82), cover.depth)),
    cloth = lying(world, { ...dry, as: rowOf("cloth").weather }),
    person = count(cloth.colour, cloth.rough, cloth.normal),
    roadCost = count(road.colour, road.rough, road.normal);
  t.diagnostic(JSON.stringify({ road: roadCost, roof, person }));
  assert.ok(roadCost.nodes <= 363 && roadCost.samples <= 9);
  assert.ok(roof.nodes <= 16 && roof.samples === 0);
  assert.ok(person.nodes <= 3 && person.samples === 0);
});
