import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Mesh, Vector3 } from "three";
import { type Candidate, exhibitOf, fitted } from "./items-candidates.ts";
import { visibleBox } from "./items-source.ts";

const row: Candidate = { kind: "lamp_table", from: "abo", size: [0.6, 1.2, 0.8], up: 0.5, turn: 90 };

test("a model is turned to our front, fits our height and longer side, and stands where ours stands", () => {
  const model = new Mesh(new BoxGeometry(2, 1, 1));
  model.position.set(3, 3, 3);
  const box = visibleBox(fitted(model, row)),
    size = box.getSize(new Vector3()),
    centre = box.getCenter(new Vector3());
  assert.ok(size.z > size.x, "the wide side lies across the front");
  assert.ok(Math.abs(size.z - 0.8) < 1e-6 && size.y <= 1.2);
  assert.ok(Math.abs(box.min.y - 0.5) < 1e-6);
  assert.ok(Math.abs(centre.x) < 1e-6 && Math.abs(centre.z) < 1e-6);
});

test("the candidates of a kind share a height and are named after our kind", () => {
  const [a, b] = [exhibitOf(row), exhibitOf({ ...row, from: "polyhaven" })];
  assert.equal(a.height, b.height);
  assert.notEqual(a.id, b.id);
  assert.equal(a.name, "lamp table, Amazon");
  const second = exhibitOf({ ...row, n: 2 });
  assert.equal(second.name, "lamp table, Amazon 2");
  assert.notEqual(second.id, a.id);
});
