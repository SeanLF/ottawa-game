import assert from "node:assert/strict";
import test from "node:test";
import { beveled } from "./bevel.ts";

type P = readonly [number, number, number];

const key = (p: P) => p.map((v) => v.toFixed(9)).join(",");

function topology(faces: readonly (readonly P[])[]) {
  const directed = new Map<string, number>();
  const total = new Map<string, number>();
  const ends = new Map<string, [P, P]>();
  for (const face of faces)
    for (let k = 0; k < face.length; k++) {
      const a = face[k],
        b = face[(k + 1) % face.length];
      const ka = key(a),
        kb = key(b);
      const dir = `${ka}->${kb}`;
      const edge = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      directed.set(dir, (directed.get(dir) ?? 0) + 1);
      total.set(edge, (total.get(edge) ?? 0) + 1);
      ends.set(edge, [a, b]);
    }
  return { directed, total, ends };
}

const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function normal(face: readonly P[]): P {
  const sum: [number, number, number] = [0, 0, 0];
  for (let k = 1; k < face.length - 1; k++) {
    const n = cross(sub(face[k], face[0]), sub(face[k + 1], face[0]));
    sum[0] += n[0];
    sum[1] += n[1];
    sum[2] += n[2];
  }
  return sum;
}

function volume(faces: readonly (readonly P[])[], center: P): number {
  let sum = 0;
  for (const face of faces)
    for (let k = 1; k < face.length - 1; k++) {
      const a = sub(face[0], center),
        b = sub(face[k], center),
        c = sub(face[k + 1], center);
      sum += dot(a, cross(b, c)) / 6;
    }
  return sum;
}

test("a fully faced block is watertight, outward and slightly smaller than its box", () => {
  const cut = 0.012;
  const made = beveled([0, 1], [0, 0.2], [0, 0.3], "fbrltd", cut);
  assert.ok(made.length > 6);
  const { directed, total } = topology(made);
  for (const [edge, count] of total) assert.equal(count, 2, `edge ${edge}`);
  for (const [dir, count] of directed) {
    assert.equal(count, 1, `directed edge ${dir}`);
    const [a, b] = dir.split("->");
    assert.equal(directed.get(`${b}->${a}`), 1, `reverse edge ${dir}`);
  }
  const center: P = [0.5, 0.1, 0.15];
  for (const face of made) {
    const points = face.reduce((sum, p) => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0]);
    const middle: P = [points[0] / face.length, points[1] / face.length, points[2] / face.length];
    assert.ok(dot(normal(face), sub(middle, center)) > 0);
  }
  const size = 1 * 0.2 * 0.3;
  const got = volume(made, center);
  assert.ok(got < size);
  assert.ok(got > 0.9 * size);
});

test("a missing back cuts nothing at out min and opens only there", () => {
  const made = beveled([0, 1], [0, 0.2], [0, 0.3], "frltd", 0.012);
  const { total, ends } = topology(made);
  const open = [...total.entries()].filter(([, count]) => count === 1);
  assert.ok(open.length > 0);
  for (const [edge] of open) {
    const [a, b] = ends.get(edge)!;
    assert.ok(Math.abs(a[2]) < 1e-9 && Math.abs(b[2]) < 1e-9, `open edge ${edge}`);
  }
  const shallow = made.flat().filter((p) => Math.abs(p[2]) < 1e-9);
  assert.ok(shallow.length > 0);
  for (const [u, y, out] of shallow) {
    assert.ok(u >= -1e-9 && u <= 1 + 1e-9);
    assert.ok(y >= -1e-9 && y <= 0.2 + 1e-9);
    assert.equal(out, 0);
  }
});

test("a single face stays the original rectangle", () => {
  const made = beveled([0, 1], [0, 0.2], [0, 0.3], "f", 0.012);
  assert.deepEqual(made, [
    [
      [0, 0, 0.3],
      [1, 0, 0.3],
      [1, 0.2, 0.3],
      [0, 0.2, 0.3],
    ],
  ]);
});
