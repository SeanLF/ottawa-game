import assert from "node:assert/strict";
import test from "node:test";
import place from "./airport.json" with { type: "json" };
import { cauldron } from "./cauldron.mjs";
import { porch } from "./extras.mjs";
import { court, gaol } from "./county.mjs";
import { gable } from "./gable.mjs";
import { kiweki, PLACES } from "./kiweki.mjs";
import { champlain, innini } from "./maccarthy.mjs";
import { line, majestic, nest, planet, reclaim } from "./outside.mjs";
import { pidaban } from "./pidaban.mjs";
import { SHELTERS } from "./shelters.mjs";
import { SAWMILLS } from "./sawmill.mjs";
import { victoria } from "./centre.mjs";
import { mill, sulphite } from "./mill.mjs";
import { wings } from "./wings.mjs";
import { wing } from "./wing.mjs";
import { STATIONS } from "./stations.mjs";
import { beast } from "./tenasco.mjs";
import { garage } from "./garage.mjs";
import { plaza } from "./plaza.mjs";
import { registry } from "./registry.mjs";
import { rideau } from "./rideau.mjs";
import { sheet } from "./sheet.mjs";
import { stewart } from "./stewart.mjs";
import { tabaret } from "./tabaret.mjs";
import { terminal } from "./terminal.mjs";

const drawn = (x: number, y: number, draw: (s: ReturnType<typeof sheet>, fine: boolean) => void, fine: boolean) => {
  const s = sheet(x, y);
  draw(s, fine);
  return s.heap.solid;
};
const PORCH = {
  path: [
    [3, 6],
    [-3, 6],
    [-3, -2],
  ],
  deep: 2.7,
  high: 3.7,
  tones: [
    [0.1, 0.2, 0.1],
    [0.1, 0.3, 0.1],
    [0.2, 0.4, 0.2],
  ],
};
const GABLE = { at: [0, 5] as [number, number], face: 90, wide: 6, from: 6, eaves: 8, rise: 3, back: 4 },
  COAT = { plain: "masonry:1", trim: [0.6, 0.6, 0.6], tone: [0.3, 0.1, 0.1], roof: ["slate", [0.1, 0.1, 0.1]] };
const THINGS = {
  court: (f: boolean) => drawn(628, 522, (s, fine) => court(s, 628, 522, fine), f),
  gaol: (f: boolean) => drawn(653, 478, (s, fine) => gaol(s, 653, 478, fine), f),
  registry: (f: boolean) => drawn(575, 488, (s, fine) => registry(s, 575, 488, fine), f),
  rideau: (f: boolean) => drawn(583, 474, (s, fine) => rideau(s, 583, 474, fine), f),
  stewart: (f: boolean) => drawn(736, 565, (s, fine) => stewart(s, 736, 565, fine), f),
  plaza: (f: boolean) => drawn(-418, 78, (s, fine) => plaza(s, -418, 78, fine), f),
  gable: (f: boolean) => drawn(0, 0, (s, fine) => gable(s, GABLE, COAT, fine), f),
  "round gable": (f: boolean) => drawn(0, 0, (s, fine) => gable(s, { ...GABLE, shape: "round" }, COAT, fine), f),
  porch: (f: boolean) => drawn(0, 0, (s, fine) => porch(s, PORCH, fine), f),
  cauldron: (f: boolean) => drawn(0, 0, (s, fine) => cauldron(s, 0, 0, fine), f),
  garage: (f: boolean) => drawn(402, 64, (s, fine) => garage(s, fine), f),
  tabaret: (f: boolean) => drawn(808.95, 421.93, (s, fine) => tabaret(s, 0, 0, fine), f),
  terminal: (f: boolean) => drawn(2198, -10951, (s, fine) => terminal(s, fine), f),
  kiweki: (f: boolean) => drawn(-375.9, 993.3, (s, fine) => kiweki(s, 0, 0, fine), f),
  pidaban: (f: boolean) => drawn(-225, 888, (s, fine) => pidaban(s, 0, 0, fine), f),
  mill: (f: boolean) => drawn(-975, 749, (s, fine) => mill(s, 0, 0, fine), f),
  victoria: (f: boolean) => drawn(-228, 465, (s, fine) => victoria(s, 0, 0, fine), f),
  wings: (f: boolean) => drawn(-242, 491, (s, fine) => wings(s, 0, 0, fine), f),
  sulphite: (f: boolean) => drawn(-873, 841, (s, fine) => sulphite(s, 0, 0, fine), f),
  wing: (f: boolean) => drawn(-232, 1056, (s, fine) => wing(s, 0, 0, fine), f),
  ...Object.fromEntries(
    [...SAWMILLS, ...SHELTERS, ...STATIONS].map(({ file, x, y, draw }) => [
      file,
      (f: boolean) => drawn(x, y, (s, fine) => draw(s, 0, 0, fine), f),
    ]),
  ),
  ...Object.fromEntries(
    Object.entries({
      champlain,
      innini,
      line,
      majestic,
      nest,
      planet,
      reclaim,
      ...Object.fromEntries(
        ["moose", "bear", "thunderbird", "jay", "otter", "walleye", "beaver"].map((n) => [n, beast(n)]),
      ),
    }).map(([n, draw]) => [n, (f: boolean) => drawn(PLACES[n][0], PLACES[n][1], (s, fine) => draw(s, 0, 0, fine), f)]),
  ),
};
const heights = ({ at }: { at: number[] }) => at.filter((_, k) => k % 3 === 1);

/** Triangles that cost nothing even far away. */
const SMALL = 1000;
test("no face of a thing is wound against its normal, and its far model is much smaller", () => {
  for (const [name, make] of Object.entries(THINGS))
    for (const fine of [true, false]) {
      const { at, up, index } = make(fine);
      for (let k = 0; k < index.length; k += 3) {
        const [a, b, c] = [0, 1, 2].map((q) => [0, 1, 2].map((e) => at[index[k + q] * 3 + e])),
          u = b.map((v, q) => v - a[q]),
          w = c.map((v, q) => v - a[q]),
          n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        if (Math.hypot(...n) > 1e-6)
          assert.ok(
            n[0] * up[index[k] * 3] + n[1] * up[index[k] * 3 + 1] + n[2] * up[index[k] * 3 + 2] > 0,
            `${name} ${fine}`,
          );
      }
      if (!fine && index.length > 3 * SMALL) assert.ok(index.length * 2 < make(true).index.length, name);
    }
});
test("the leaf cauldron is as high as in the photos and its leaves stay within its circle", () => {
  const all = THINGS.cauldron(true),
    z = heights(all);
  assert.ok(Math.max(...z) > 5.8 && Math.max(...z) < 6.5);
  for (let k = 0; k < all.at.length; k += 3) assert.ok(Math.hypot(all.at[k], all.at[k + 2]) < 2.6);
});
test("the terminal has a roof as high as the scan and one gangway per long bridge", () => {
  const z = heights(THINGS.terminal(true));
  assert.ok(Math.abs(Math.max(...z) - 22.4) < 1);
  assert.ok(place.bridges.every(([a, b, c, d]) => Math.hypot(a - c, b - d) > 23));
});
