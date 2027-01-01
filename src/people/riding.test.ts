import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DataUtils, DoubleSide, Matrix3, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import aboard from "./aboard.json" with { type: "json" };
import { BODY_SPECS, buildCarGeometry, carSeats, CAR_PARTS } from "../../vendor/slop-newyork/cars.js";
import { cabin, floorOf } from "../traffic/cabin.ts";
import fine from "../traffic/fine.json" with { type: "json" };
import { frame } from "../you/fit.ts";
import { backOf } from "./aboard.ts";
import raw from "./riding.json" with { type: "json" };
import { type Seat, seatedBody, seatsFor } from "./riding.ts";
import type { Place } from "./sitting.ts";

const traffic = readFileSync(new URL("../traffic/traffic.ts", import.meta.url), "utf8");
test("every smooth vehicle that shows people uses the shared passengers", () => {
  assert.match(traffic, /passengers/);
  assert.match(traffic, /seatsFor/);
  for (const model of Object.keys(raw.smooth)) {
    const seats = seatsFor(model, 7);
    assert.ok(
      seats.some((s) => s.pose === "drive"),
      model,
    );
    assert.ok(seats.length >= 1 && seats.length <= 3, model);
  }
});
test("a taxi sometimes carries a fare behind the driver, like the painted stand-in did", () => {
  const all = Array.from({ length: 4096 }, (_, own) => seatsFor("taxi", own).length);
  assert.ok(all.some((n) => n === 2));
  assert.ok(all.filter((n) => n === 2).length > 4096 * 0.5);
});

const folk = new URL("../../builder/page/models/folk/", import.meta.url),
  file = (name: string) => new URL(name, folk),
  clearance = 0.02,
  seeds = 4096;
interface Baked {
  people: string[];
  bones: number;
  skulls: number[][];
  rows: number[];
  poses: Record<Place, [number, number]>;
}
test("every seated skull clears the roof by two centimetres and stays inside the glass", {
  skip: !existsSync(file("seated.pose")),
}, (t) => {
  const baked: Baked = JSON.parse(readFileSync(file("seated.json"), "utf8")),
    { people }: { people: Record<string, { skull: { size: number[] } }> } = JSON.parse(
      readFileSync(file("seats.json"), "utf8"),
    ),
    bytes = readFileSync(file("seated.pose")),
    cells = Float32Array.from(
      new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2),
      DataUtils.fromHalfFloat,
    ),
    head = frame.bones.indexOf("head"),
    material = new MeshBasicMaterial({ side: DoubleSide }),
    failures: string[] = [];
  assert.equal(baked.bones, frame.bones.length);
  assert.ok(head >= 0 && baked.people.length > 0);
  for (const [model, row] of Object.entries(fine)) {
    const spec = seatedBody(model, BODY_SPECS[row.spec as keyof typeof BODY_SPECS]),
      shell = new Mesh(buildCarGeometry(spec, false, cabin(spec)), material),
      parts = shell.geometry.getAttribute("partId"),
      seats = new Map<string, Seat>();
    if ("scale" in row) shell.scale.fromArray(row.scale);
    shell.updateMatrixWorld();
    const driver = seatsFor(model, 0)[0],
      front = carSeats(spec)[0],
      wheel = spec.interior.wheel;
    assert.ok(wheel && front.y > floorOf(spec), model);
    for (const sign of [-1, 1]) {
      const rim = new Vector3(front.left + sign * wheel.radius, front.y + wheel.up, front.z + wheel.ahead).multiply(
          shell.scale,
        ),
        hand = new Vector3(
          driver.x + sign * aboard.grip.radius,
          driver.y + aboard.grip.up,
          driver.z + aboard.grip.ahead,
        );
      assert.ok(rim.distanceTo(hand) < 1e-6, model);
    }
    const hit = (from: Vector3, way: Vector3) =>
      new Raycaster(from, way).intersectObject(shell).find((h) => h.face && parts.getX(h.face.a) === CAR_PARTS.WINDOW)
        ?.point;
    for (let own = 0; own < seeds; own++)
      for (const s of seatsFor(model, own)) seats.set([s.seed - own, s.pose].join(" "), s);
    const rule = raw.smooth[model as keyof typeof raw.smooth];
    assert.equal(seats.size, 1 + Number(rule.along > 0) + 2 * Number(rule.rear > 0), model);
    for (const [name, s] of seats) {
      let gap = Infinity,
        side = Infinity;
      const [first, count] = baked.poses[s.pose];
      for (const [who, id] of baked.people.entries())
        for (let k = 0; k < count; k++) {
          const offset = ((baked.rows[who] + first + k) * baked.bones + head) * 12,
            pose = new Matrix4().fromArray([...cells.subarray(offset, offset + 12), 0, 0, 0, 1]).transpose(),
            centre = new Vector3()
              .fromArray(baked.skulls[who])
              .applyMatrix4(pose)
              .add(new Vector3(s.x, s.y, s.z - backOf(s.pose))),
            size = new Vector3().fromArray(people[id].skull.size),
            shape = new Matrix3().setFromMatrix4(pose.scale(size)),
            edge = (axis: Vector3) =>
              axis.applyMatrix3(shape.clone().transpose()).normalize().applyMatrix3(shape).add(centre),
            up = new Vector3(0, 1, 0),
            across = new Vector3(Math.sign(s.x), 0, 0),
            top = edge(up.clone()),
            out = edge(across.clone());
          for (const direction of [-1, 1]) {
            const sway = new Vector3(across.x * aboard.sway.across, 0, direction * aboard.sway.along),
              crown = top.clone().addScaledVector(sway, (top.y - s.y) ** 2),
              temple = out.clone().addScaledVector(sway, (out.y - s.y) ** 2),
              roof = hit(crown.clone().setY(0), up),
              glass = hit(temple.clone().setX(0), across);
            assert.ok(roof, model);
            gap = Math.min(gap, roof.y - crown.y);
            side = Math.min(side, glass ? Math.abs(glass.x) - Math.abs(temple.x) : -Infinity);
          }
        }
      const line = `${model} ${name} roof ${(gap * 100).toFixed(2)} side ${(side * 100).toFixed(2)}`;
      t.diagnostic(line);
      if (!(gap >= clearance && side > 0)) failures.push(line);
    }
  }
  assert.deepEqual(failures, []);
});
