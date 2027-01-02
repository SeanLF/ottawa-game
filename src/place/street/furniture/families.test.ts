import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import kinds from "../../../../builder/kinds.json" with { type: "json" };
import { forms } from "./construction-works.ts";
import { families, family, familyOf, settingsOf } from "./families.ts";

test("every variant in the table exists as a shape", () => {
  const shapes = new Set<string>(forms().keys());
  for (const kind of kinds as unknown as { looks: { parts: string[][] }[] }[])
    for (const { parts } of kind.looks) for (const [name] of parts) if (name) shapes.add(name);
  for (const [name, shape] of Object.entries(families))
    for (const variant of Object.keys(shape.variants)) {
      assert.equal(familyOf(variant), name, variant);
      assert.ok(shapes.has(variant), variant);
    }
});

test("the schema refuses an unknown setting", () => {
  assert.throws(() =>
    family.parse({
      shape: "hut",
      shared: { deep: 5, trim: "#e6dcc6", wood: ["#8a6b4a", "#6b5138"] },
      variants: {
        hut_red: {
          wide: 5,
          wall: ["#7d2a24", "#6e241f", "#863129"],
          roof: ["#5b5148", "#534940", "#4a4139"],
          shade: ["#e6dcc6", "#7d2a24"],
          serve: "fryer",
          extra: 1,
        },
      },
    }),
  );
  assert.equal(familyOf("bench"), null);
  assert.equal(settingsOf("bench"), null);
});

test("the hut geometry is the same as before the table", () => {
  const shapes = forms(),
    expected = {
      hut_red: "707b0b60545e7903bd38a8feb446510b39b37dd7d8aba406d221180ce940701b",
      hut_blue: "4b6171f770c3d7497d3798f264bf369a138de809f0815a9e7f3e935265a1639a",
    } as const;
  for (const [name, hash] of Object.entries(expected)) {
    const g = shapes.get(name)?.near;
    assert.ok(g, name);
    const pos = Buffer.from(new Float32Array(g.getAttribute("position").array).buffer),
      dye = Buffer.from(new Uint8Array(g.getAttribute("dye").array).buffer);
    assert.equal(createHash("sha256").update(pos).update(dye).digest("hex"), hash, name);
  }
  const red = settingsOf("hut_red");
  assert.ok(red && "serve" in red);
  assert.equal(red.serve, "fryer");
  assert.equal(red.wide, 5);
});
