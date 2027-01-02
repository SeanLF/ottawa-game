import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DataUtils, DoubleSide, Matrix3, Matrix4, Mesh, MeshBasicMaterial, Ray, Raycaster, Vector3 } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshBVH } from "three-mesh-bvh";
import { BODY_SPECS, buildCarGeometry, CAR_PARTS, carSeats } from "../../../vendor/slop-newyork/cars.js";
import { cabin, cushionOf, floorOf } from "../traffic/car-interior.ts";
import fine from "../traffic/detailed-cars.json" with { type: "json" };
import aboard from "./aboard.json" with { type: "json" };
import { backOf } from "./aboard.ts";
import { footwells } from "./footwell.ts";
import { frame, isHers } from "./frame.ts";
import raw from "./riding.json" with { type: "json" };
import { type Seat, seatedBody, seatsFor } from "./riding.ts";
import type { Place } from "./sitting.ts";

const cabins = readFileSync(new URL("../traffic/vehicle-cabins.ts", import.meta.url), "utf8");
test("every smooth vehicle that shows people uses the shared passengers", () => {
  assert.match(cabins, /passengers/);
  assert.match(cabins, /seatsFor/);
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

const folk = new URL("../../../builder/page/models/folk/", import.meta.url),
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
test("every passenger clears the roof by two centimetres, stays inside the glass and above the underbody without more knee intrusion", {
  skip: !existsSync(file("seated.pose")),
}, async (t) => {
  const baked: Baked = JSON.parse(readFileSync(file("seated.json"), "utf8")),
    { people }: { people: Record<string, { skull: { size: number[] } }> } = JSON.parse(
      readFileSync(file("seats.json"), "utf8"),
    ),
    bytes = readFileSync(file("seated.pose")),
    cells = Float32Array.from(
      new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2),
      DataUtils.fromHalfFloat,
    ),
    fitted = footwells(new Uint8Array(bytes).buffer, baked),
    changed = Float32Array.from(fitted.table, DataUtils.fromHalfFloat),
    bodies = await vertices(baked),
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
    const original = BODY_SPECS[row.spec as keyof typeof BODY_SPECS],
      exterior = new MeshBVH(buildCarGeometry(original, false).scale(...shell.scale.toArray())),
      interior = new MeshBVH(shell.geometry.clone().scale(...shell.scale.toArray())),
      ray = new Ray(new Vector3(), new Vector3(0, 1, 0)),
      forward = new Ray(new Vector3(), new Vector3(0, 0, 1)),
      under = (p: Vector3) => {
        ray.origin.copy(p).setY(0);
        return exterior.raycastFirst(ray, DoubleSide)!.point.y;
      };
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
      const rowIndex = Number(s.z !== driver.z),
        seat = carSeats(spec)[rowIndex],
        priorSeat = carSeats(original)[rowIndex],
        origin = new Vector3(s.x, s.y, s.z - backOf(s.pose)),
        prior = origin.clone().setZ(priorSeat.z * shell.scale.z - backOf(s.pose)),
        cushion = cushionOf(spec, s.x / shell.scale.x, seat.y, seat.z).getAttribute("position"),
        corners = Array.from({ length: cushion.count }, (_, i) =>
          new Vector3().fromBufferAttribute(cushion, i).multiply(shell.scale),
        ),
        base = Math.min(...corners.map((v) => v.y)),
        cushionGap = Math.min(...corners.map((v) => v.y - under(v))),
        oldGap = Math.min(...corners.map((v) => v.y - under(v.clone().add(new Vector3(0, 0, prior.z - origin.z))))),
        edgeZ = Math.max(...corners.map((v) => v.z)) + epsilon,
        depth = (at: Vector3) => {
          forward.origin.copy(at).setZ(edgeZ);
          const face = interior.raycastFirst(forward, DoubleSide);
          return face ? Math.max(0, at.z - face.point.z) : 0;
        };
      let old = Infinity,
        oldSpace = Infinity,
        bottom = Infinity,
        space = Infinity,
        knees = 0,
        was = 0,
        worse = 0;
      let gap = Infinity,
        side = Infinity;
      const [first, count] = baked.poses[s.pose];
      for (const [who, id] of baked.people.entries())
        for (let k = 0; k < count; k++) {
          const index = baked.rows[who] + first + k,
            before = limits(bodies[who], cells, index, prior, under, depth),
            after = limits(bodies[who], changed, index + fitted.offset(s.feet), origin, under, depth);
          old = Math.min(old, before.low);
          bottom = Math.min(bottom, after.low);
          oldSpace = Math.min(oldSpace, before.gap);
          space = Math.min(space, after.gap);
          was = Math.max(was, before.knee);
          knees = Math.max(knees, after.knee);
          worse = Math.max(worse, after.knee - before.knee);
          const offset = ((index + fitted.offset(s.feet)) * baked.bones + head) * 12,
            pose = new Matrix4().fromArray([...changed.subarray(offset, offset + 12), 0, 0, 0, 1]).transpose(),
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
      const cm = (m: number) => (m * 100).toFixed(2),
        pair = (a: number, b: number) => cm(a) + " → " + cm(b),
        line = [
          model,
          name,
          "cm",
          "roof",
          cm(gap),
          "side",
          cm(side),
          "body above road",
          pair(old, bottom),
          "body above underside",
          pair(oldSpace, space),
          "cushion above road",
          cm(base),
          "cushion above underside",
          pair(oldGap, cushionGap),
          "knee intrusion",
          pair(was, knees),
          "worst increase",
          cm(worse),
        ].join(" ");
      t.diagnostic(line);
      if (
        !(bottom >= road && space > 0 && base >= road && cushionGap > 0 && worse <= 0 && gap >= clearance && side > 0)
      )
        failures.push(line);
    }
  }
  assert.deepEqual(failures, []);
});

const epsilon = 1e-5,
  road = 0.12,
  kneeRadius = 0.105,
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
interface Vertex {
  p: Vector3;
  joints: number[];
  weights: number[];
  knee: boolean;
}
const vertices = async (baked: Baked) => {
  const bodies = baked.people.map(() => [] as Vertex[]);
  const load = async (name: string, who?: number) => {
    const { scene } = await loader.parseAsync(new Uint8Array(readFileSync(file(name + ".glb"))).buffer, "");
    scene.updateMatrixWorld();
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const { position, skinIndex, skinWeight, _tile } = o.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const n = who ?? _tile.getX(i),
          rest = isHers(baked.people[n]) ? frame.hers.rest : frame.his.rest,
          p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld),
          knee = ["calf_l", "calf_r"].some(
            (b) => p.distanceTo(new Vector3(...rest[frame.bones.indexOf(b)])) < kneeRadius,
          );
        bodies[n].push({
          p,
          knee,
          joints: [0, 1, 2].map((q) => skinIndex.getComponent(i, q)),
          weights: [0, 1, 2].map((q) => skinWeight.getComponent(i, q)),
        });
      }
    });
  };
  await load("seated");
  for (const [who, id] of baked.people.entries())
    for (const coat of ["", "-coat-3"]) for (const level of ["near", "far"]) await load(id + coat + "-" + level, who);
  for (const body of bodies) assert.ok(body.some((v) => v.knee));
  return bodies;
};
const limits = (
  body: Vertex[],
  cells: Float32Array,
  row: number,
  origin: Vector3,
  under: (p: Vector3) => number,
  depth: (p: Vector3) => number,
) => {
  const bones = frame.bones.map((_, i) => {
      const start = (row * frame.bones.length + i) * 12;
      return new Matrix4().fromArray([...cells.subarray(start, start + 12), 0, 0, 0, 1]).transpose();
    }),
    point = new Vector3(),
    temp = new Vector3();
  let low = Infinity,
    gap = Infinity,
    knee = 0;
  for (const v of body) {
    point.setScalar(0);
    for (let i = 0; i < 3; i++)
      if (v.weights[i]) point.addScaledVector(temp.copy(v.p).applyMatrix4(bones[v.joints[i]]), v.weights[i]);
    point.add(origin);
    low = Math.min(low, point.y);
    if (point.y < origin.y) gap = Math.min(gap, point.y - under(point));
    if (v.knee) knee = Math.max(knee, depth(point));
  }
  assert.ok(Number.isFinite(low) && Number.isFinite(gap));
  return { low, knee, gap };
};
