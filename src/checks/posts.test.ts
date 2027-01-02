import assert from "node:assert/strict";
import { test } from "node:test";
import { roadway } from "../place/ground/roads/road-network.ts";
import { POSTS } from "../play/police/posts.ts";

const HOME = process.env.CITY ?? "http://127.0.0.1:8318";
test("nobody on guard stands in the road", async () => {
  const answer = await fetch(`${HOME}/drives`);
  assert.ok(answer.ok);
  const { ways } = (await answer.json()) as { ways: number[][] },
    inRoad = roadway(ways),
    wrong = POSTS.filter((p) => p.kind !== "car")
      .flatMap((p) => [p, ...(p.to ? [p.to] : [])].map(({ x, y }) => ({ key: p.key, x, y })))
      .filter(({ x, y }) => inRoad(x, y, 1.4));
  assert.deepEqual(wrong, []);
});
