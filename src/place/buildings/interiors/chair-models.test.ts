import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { filesFor, measured, seating, stood } from "./chair-models.ts";
import { Mason } from "./geometry-builder.ts";
import { putSeat } from "./seats.ts";

const row = { width: 0.6, depth: 0.5, seatHeight: 0.46 };
const chair = () => {
  const root = new THREE.Group(),
    seat = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2)),
    back = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.2));
  seat.position.set(0, 0.5, 0);
  back.position.set(0, 1, -0.9);
  root.add(seat, back);
  return measured(root);
};

test("a model sits at our seat height and footprint, its front the way the sitter looks", () => {
  const model = chair();
  assert.equal(model.seat, 1);
  const place = stood(model, { at: [3, 4], turn: 0, z: 2 }, row),
    front = new THREE.Vector3(0, 1, 1).applyMatrix4(place),
    back = new THREE.Vector3(0, 1, -1).applyMatrix4(place);
  assert.ok(Math.abs(front.y - 2 - row.seatHeight) < 1e-6);
  assert.ok(Math.abs(front.x - 3.25) < 1e-6 && Math.abs(front.z + 4) < 1e-6);
  assert.ok(Math.abs(back.x - 2.75) < 1e-6);
});

test("a swapped seat adds no drawn boxes, and a kind without a model is still ours", () => {
  const paint = new Mason(),
    seats = seating({ armchair: chair() });
  paint.seats = seats.put;
  putSeat(paint, "chair", 1, { at: [0, 0], turn: 0, z: 0, as: "armchair" });
  assert.equal(paint.index.length, 0);
  assert.equal(seats.meshes()[0].count, 1);
  putSeat(paint, "chair", 1, { at: [0, 0], turn: 0, z: 0 });
  assert.ok(paint.index.length > 0);
});

test("grand buildings and the old city take one set, today's city another, the rest keep ours", () => {
  assert.match(filesFor("chateau", "today")!.sofa, /ph-sofa/);
  assert.match(filesFor("elgin", "old")!.chair, /ph-chair/);
  assert.match(filesFor("elgin", "today")!.chair, /abo-chair/);
  assert.equal(filesFor("elgin", "solarpunk"), null);
});
