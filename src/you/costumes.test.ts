import assert from "node:assert/strict";
import { test } from "node:test";
import { CUTS } from "../people/clothes.ts";
import wardrobe from "../people/wardrobe.json" with { type: "json" };
import feats from "../feats/feats.json" with { type: "json" };
import { COSTUMES, costumeOf, earns, nameOf, notice, notices, OUTFITS, rests } from "./costumes.ts";
import { keyOf, outfitOf, outfitted, ready, recipe, settled, tailor, worn } from "./recipe.ts";

const near = { x: 2, y: 0, face: Math.PI, own: 0, child: false, spared: false, mountie: false, officer: false },
  him = { x: 0, y: 0 };
const asker = (more = {}) => {
  for (let own = 0; own < 400; own += 1) {
    const p = { ...near, own, ...more };
    if (notice("hockey", false, him, p, 0)) return p;
  }
  throw new Error("nobody asks");
};
test("every costume has a model of its own body for a man and for a woman", () => {
  for (const id of COSTUMES)
    for (const body of ["man", "woman"] as const) {
      const c = costumeOf(id, body);
      assert.ok(nameOf(id, body), id);
      if (c.model === null || c.person === null || c.cut === null) {
        assert.ok(c.wear[0] < 0, `${id} is painted on his own body`);
        continue;
      }
      const suit = (wardrobe.suits as Record<string, { bodies: string[] } | undefined>)[c.model];
      assert.ok(c.person.startsWith(body === "man" ? "Male_Adult" : "Female_Adult"), id);
      assert.ok(
        suit
          ? suit.bodies.includes(c.person)
          : c.person in (c.model === "coat-3" ? wardrobe.people : wardrobe.olden.people),
        `${id} ${body}`,
      );
      assert.ok(CUTS.includes(c.cut), id);
    }
});
test("a recipe saved before there were costumes is read as his own clothes", () => {
  const { costume, ...old } = ready("Male_Adult_08");
  assert.equal(costume, "none");
  assert.deepEqual(recipe.parse(old), ready("Male_Adult_08"));
  assert.equal(recipe.parse({ ...old, costume: "pirate" }).costume, "none");
});
test("a costume changes the clothes and not the person", () => {
  const own = ready("Female_Adult_08"),
    dressed = { ...own, costume: "hockey" as const };
  assert.equal(worn(own), null);
  assert.equal(tailor(dressed), "Female_Adult_09");
  assert.notEqual(keyOf(own), keyOf(dressed));
  assert.equal(worn(dressed)?.person, "Female_Adult_09");
});
test("a Mountie salutes only a Mountie", () => {
  const officer = { ...near, mountie: true, officer: true };
  assert.deepEqual(notice("mountie", false, him, officer, 0), { does: "salutes" });
  assert.equal(notice("hockey", false, him, officer, 0), null);
  assert.equal(notice("mountie", false, him, { ...officer, mountie: false }, 0), null);
  assert.equal(notice("mountie", false, him, { ...officer, face: 0 }, 0), null);
});
test("children, and people in religious dress, are left out of it", () => {
  const p = asker();
  assert.equal(notice("hockey", false, him, { ...p, child: true }, 0), null);
  assert.equal(notice("hockey", false, him, { ...p, spared: true }, 0), null);
});
test("a question comes from few people, close by, and seldom", () => {
  const all = Array.from({ length: 1000 }, (_, own) => notice("hockey", false, him, { ...near, own }, own)).filter(
    Boolean,
  ).length;
  assert.ok(all > 220 && all < 380, `${all}`);
  assert.equal(notice("hockey", false, him, { ...asker(), x: notices.far + 1 }, 0), null);
  for (let k = 0; k < 50; k += 1) assert.ok(rests(k) >= notices.rests[0] && rests(k) <= notices.rests[1]);
});
test("in the 1890s nobody is surprised at the clothes of the 1890s", () =>
  assert.equal(notice("1890s", true, him, asker(), 0), null));
test("an outfit is made of clothes that exist for that body, takes a costume off, and is known again", () => {
  for (const id of OUTFITS)
    for (const first of ["Male_Adult_08", "Female_Adult_08"]) {
      const own = { ...ready(first), costume: "hockey" as const },
        dressed = outfitted(own, id);
      assert.deepEqual(settled(dressed), dressed);
      assert.equal(dressed.costume, "none");
      assert.equal(dressed.face, own.face);
      assert.equal(outfitOf(dressed), id);
      assert.equal(outfitOf(own), null);
      assert.equal(outfitOf({ ...dressed, topColour: "pink" }), null);
    }
});
test("what has to be earned names an achievement that exists, whose reward says that it is his", () => {
  const got = [...COSTUMES, ...OUTFITS].flatMap((id) => {
    const by = earns(id);
    return by && "feat" in by ? [by.feat] : [];
  });
  assert.equal(got.length, 4);
  assert.equal(new Set(got).size, got.length);
  for (const id of got)
    assert.ok(
      feats.some((f) => f.id === id),
      id,
    );
});
test("the Canada Day outfits replace the selected clothes", () => {
  for (const face of ["Male_Adult_08", "Female_Adult_08"]) {
    const own = ready(face);
    for (const costume of ["shirt", "captain"] as const) {
      const dressed = { ...own, costume };
      assert.notEqual(tailor(dressed), face);
      assert.equal(dressed.face, face);
      assert.equal(worn(dressed)?.cut, costume === "shirt" ? "tee" : "captain");
    }
  }
});
test("judges share one robe and can wear each variation", () => {
  for (const body of ["man", "woman"] as const) {
    const robes = ["judge", "judge-red", "judge-sash"].map((id) => {
      assert.ok(
        COSTUMES.some((costume) => costume === id),
        id,
      );
      return costumeOf(id as (typeof COSTUMES)[number], body);
    });
    assert.deepEqual(
      robes.map((robe) => robe.model),
      ["robe-1", "robe-1", "robe-1"],
    );
    assert.deepEqual(
      robes.map((robe) => robe.cut),
      ["robe", "robe", "robe"],
    );
    assert.equal(new Set(robes.map((robe) => robe.wear.join())).size, 3);
  }
});
