import assert from "node:assert/strict";
import test from "node:test";
import { meetsPart } from "./aimed.ts";
import { huts } from "./huts.ts";
import { works } from "./works.ts";

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  SIZES = {
    hut_red: [5, 5],
    hut_blue: [4.6, 5],
  } as const,
  NAMES = Object.keys(SIZES) as (keyof typeof SIZES)[];
const backs = (name: keyof typeof SIZES) => {
  const work = works.find((w) => w.parts.some(([part]) => part === name));
  assert.ok(work, name);
  return work.back;
};
const inspect = (name: keyof typeof SIZES) => {
  const g = huts[name](backs(name)),
    dye = g.getAttribute("dye"),
    looks = new Set<number>(),
    colors = new Set<string>(),
    bright: string[] = [];
  g.computeBoundingBox();
  let maxSat = 0,
    maxValue = 0;
  for (let k = 0; k < dye.count; k += 1) {
    const r = dye.getX(k),
      gr = dye.getY(k),
      b = dye.getZ(k),
      code = Math.floor((dye.getW(k) * 255) / 16 + 0.02),
      max = Math.max(r, gr, b),
      min = Math.min(r, gr, b),
      sat = max ? (max - min) / max : 0;
    looks.add(code);
    colors.add(
      `#${[r, gr, b]
        .map((v) =>
          Math.round(v * 255)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")}`,
    );
    maxSat = Math.max(maxSat, sat);
    maxValue = Math.max(maxValue, max);
    if (max > 0.93 || sat > 0.8) bright.push(`${code}:${max.toFixed(2)}:${sat.toFixed(2)}`);
  }
  return {
    g,
    tris: (g.index?.count ?? 0) / 3,
    box: g.boundingBox,
    looks,
    colors,
    bright,
    maxSat,
    maxValue,
  };
};
test("the huts keep their names, their footprint and stay under the triangle budget", () => {
  assert.deepEqual(Object.keys(huts).sort(), ["hut_blue", "hut_name", "hut_red", "stone_front"]);
  for (const name of NAMES) {
    const { tris, box } = inspect(name),
      [wide, deep] = SIZES[name];
    assert.ok(tris > 4000 && tris < 9000, `${name}: ${tris}`);
    assert.ok(box, name);
    assert.ok(Math.abs(box.min.y + 0.3) < 0.01, `${name} base ${box.min.y}`);
    assert.ok(box.max.y > 4.2 && box.max.y < 4.45, `${name} peak ${box.max.y}`);
    assert.ok(box.min.x < -(wide / 2 + 0.3) && box.min.x > -(wide / 2 + 0.5), `${name} left ${box.min.x}`);
    assert.ok(box.max.x > wide / 2 + 0.3 && box.max.x < wide / 2 + 0.5, `${name} right ${box.max.x}`);
    assert.ok(box.min.z < -deep - 0.25 && box.min.z > -deep - 0.5, `${name} back ${box.min.z}`);
    assert.ok(box.max.z > 1.2 && box.max.z < 1.45, `${name} front ${box.max.z}`);
  }
});
test("the hatch is open, the frame and wall close around it, and the size is kept", () => {
  for (const name of NAMES) {
    const { g } = inspect(name);
    for (const x of [-0.9, 0, 0.9])
      for (const y of [1.35, 1.75]) {
        const hit = meetsPart(g, IDENTITY, [x, y, 5], [0, 0, -1], 20);
        assert.ok(hit && hit.far > 6.3, `${name} blocked at ${x},${y}: ${hit?.far}`);
      }
    for (const x of [-2, 2]) {
      const hit = meetsPart(g, IDENTITY, [x, 1.6, 5], [0, 0, -1], 20);
      assert.ok(hit && hit.far < 5.3, `${name} wall open at ${x}: ${hit?.far}`);
    }
  }
});
test("the huts use muted paint, wood and fabric, with lit insides and only the ice cream case in glass", () => {
  for (const name of NAMES) {
    const { looks, colors, bright, maxSat, maxValue } = inspect(name),
      required = name === "hut_red" ? ["#7d2a24", "#e6dcc6", "#8a6b4a"] : ["#c98f98", "#46607f", "#e6dcc6", "#8a6b4a"];
    assert.deepEqual(bright, [], name);
    assert.ok(maxSat <= 0.8 && maxValue <= 0.93, `${name} ${maxSat} ${maxValue}`);
    for (const color of required) assert.ok(colors.has(color), `${name} missing ${color}`);
    assert.ok(looks.has(0) && looks.has(1) && looks.has(3) && looks.has(6), `${name} ${[...looks].sort()}`);
    assert.equal(looks.has(5), name === "hut_blue", `${name} glass`);
  }
});

test("each hut has a boarded door at its back, inside its outline", () => {
  for (const name of NAMES) {
    const { g } = inspect(name),
      [wide, deep] = SIZES[name],
      half = wide / 2,
      from = -deep - 1.5,
      hits: { x: number; y: number; far: number }[] = [];
    for (const y of [0.4, 1, 1.8])
      for (let x = -half + 0.08; x <= half - 0.08; x += 0.08) {
        const hit = meetsPart(g, IDENTITY, [x, y, from], [0, 0, 1], 4);
        if (hit && hit.look === 1 && hit.far < 1.47) hits.push({ x, y, far: hit.far });
      }
    const xs = hits.map((h) => h.x),
      ys = new Set(hits.map((h) => h.y));
    assert.ok(xs.length > 0, `${name}: no door`);
    assert.ok(Math.max(...xs) - Math.min(...xs) > 0.6, `${name}: door narrow`);
    assert.ok(ys.size === 3, `${name}: door heights ${[...ys]}`);
    assert.ok(
      xs.every((x) => x > -half && x < half),
      `${name}: door outside`,
    );
  }
});
test("each hut names its back parts beside it in works.json", () => {
  for (const name of NAMES) {
    const back = works.find((w) => w.parts.some(([part]) => part === name))?.back ?? [];
    assert.ok(back.includes("door") && back.includes("vent") && back.includes("electric"), `${name}: ${back}`);
    assert.equal(back.filter((p) => p === "gas" || p === "crates").length, 1, `${name}: ${back}`);
  }
});
