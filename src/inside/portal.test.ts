import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { type Look, type Opening, portal } from "./portal.ts";

const WIDE = 1440,
  TALL = 810,
  RATIO = 2;
/** A renderer that only writes down what it is asked to do. */
const paper = () => {
  const said: { what: "marks" | "fill" | "clear"; refs: number[]; port: number[]; box: number[] }[] = [];
  let port = [0, 0, WIDE / RATIO, TALL / RATIO],
    box: number[] = [];
  const say = (what: "marks" | "fill" | "clear", refs: number[] = []): void => {
    said.push({ what, refs, port, box });
  };
  const fake = {
    autoClear: true,
    getPixelRatio: () => RATIO,
    getDrawingBufferSize: (v: THREE.Vector2) => v.set(WIDE, TALL),
    setScissorTest: () => {},
    setViewport: (...v: number[]) => {
      port = v;
    },
    setScissor: (...v: number[]) => {
      box = v;
    },
    clear: () => {
      say("clear");
    },
    render: (scene: THREE.Scene) => {
      const shown = scene.children.filter(
        (o): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => o instanceof THREE.Mesh && o.visible,
      );
      say(
        shown.some((m) => m.material.stencilFunc === THREE.AlwaysStencilFunc) ? "marks" : "fill",
        shown.map((m) => m.material.stencilRef),
      );
    },
  };
  return { said, port: () => port, renderer: fake as unknown as THREE.WebGLRenderer };
};
const eye = new THREE.PerspectiveCamera(68, WIDE / TALL, 0.12, 2600),
  door = (x: number, y: number): Opening => ({ at: [x, y], out: [0, -1], half: 2, low: 0, high: 3 });
eye.position.set(0, 1.7, 0);
eye.updateMatrixWorld();

test("a view that never looked for a door draws in the whole picture all the same", () => {
  const seen = [{ o: door(0, 8), box: { x: 500, y: 300, w: 400, h: 200 } }],
    { said, port, renderer } = paper();
  let drawn = false;
  portal(renderer).draw(
    eye,
    [
      {
        seen,
        back: new THREE.Color(),
        world: (own) => {
          drawn = true;
          assert.deepEqual(port(), [250, 150, 200, 100]);
          assert.ok(own.projectionMatrix.elements.every(Number.isFinite));
        },
      },
    ],
    false,
  );
  assert.ok(drawn);
  for (const { what, port: at } of said)
    if (what !== "clear") assert.deepEqual(at, [0, 0, WIDE / RATIO, TALL / RATIO], what);
  assert.deepEqual(port(), [0, 0, WIDE / RATIO, TALL / RATIO]);
});
test("every opening is marked before the first room is drawn, each room with its own mark", () => {
  const { said, renderer } = paper(),
    order: string[] = [],
    look = (name: string, ...x: number[]): Look => ({
      seen: x.map((at) => ({ o: door(at, 8), box: { x: 100, y: 100, w: 50, h: 50 } })),
      back: new THREE.Color(),
      world: () => {
        order.push(name);
        said.push({ what: "fill", refs: [], port: [], box: [] });
      },
    });
  portal(renderer).draw(eye, [look("centre", -9, -4), look("shops", 0, 5, 9)], false);
  const marks = said.filter((s) => s.what === "marks"),
    at = said.findIndex((s) => s.what === "marks");
  assert.equal(marks.length, 1);
  assert.ok(at < said.findIndex((s) => s.what === "fill"));
  assert.deepEqual(marks[0].refs, [2, 2, 3, 3, 3]);
  assert.deepEqual(
    said.filter((s) => s.what === "fill" && s.refs.length).map((s) => s.refs),
    [
      [2, 2],
      [3, 3],
    ],
  );
  assert.deepEqual(order, ["centre", "shops"]);
});
