import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Scene } from "three";
import { pictureOf } from "./portal-view.ts";

const camera = new PerspectiveCamera(),
  city = { kind: "city" as const, scene: new Scene(), camera },
  room = { kind: "room" as const, scene: new Scene(), camera };

test("on the street only the city is drawn", () => {
  assert.deepEqual(pictureOf(city, null, false), [city]);
});

test("the room is drawn above the city when an opening is visible", () => {
  assert.deepEqual(pictureOf(city, room, true), [city, room]);
});

test("the city is left out when the room has no visible opening", () => {
  assert.deepEqual(pictureOf(city, room, false), [room]);
});
