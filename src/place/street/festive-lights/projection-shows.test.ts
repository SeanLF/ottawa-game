import assert from "node:assert/strict";
import { test } from "node:test";
import stages from "../../../base/sound/stages.json" with { type: "json" };
import { named } from "../../../life/events/event-schedule.ts";
import table from "./hill.json" with { type: "json" };
import { scenes } from "./projection-scenes.ts";
import { onWall, reel, type Season, seen } from "./projection-shows.ts";

const seasons = Object.keys(table.shows) as Season[];
test("every scene of both shows exists, so the wall never goes dark in the middle", () => {
  for (const s of seasons) for (const id of table.shows[s].scenes) assert.ok(scenes[id], id);
});
test("one scene comes over the other without a jump, and after the last the first follows", () => {
  for (const s of seasons)
    for (let k = 1; k <= table.shows[s].scenes.length; k += 1) {
      const before = reel(s, k * table.each - 0.001),
        after = reel(s, k * table.each + 0.001);
      assert.equal(before.next, after.now);
      assert.ok(before.over > 0.99 && after.over === 0);
      assert.ok(Math.abs(before.fresh - after.age) < 0.01, "its clock runs on");
    }
});
test("both shows are found in the search, have music, and are seen from where the search puts him", () => {
  for (const s of seasons) {
    const { id } = table.shows[s],
      e = named.find((o) => o.id === id);
    assert.ok(e, id);
    assert.ok(stages.some((o) => o.id === id));
    const [x, y, look] = e.see,
      { side, before } = onWall(x, y);
    assert.ok(before > 40 && Math.abs(side) < 60);
    assert.ok(seen(x, y, 0));
    assert.ok(Math.cos(look - Math.atan2(table.mid[1] - y, table.mid[0] - x)) > 0.95, "he looks at the tower");
  }
});
test("it is not drawn for somebody behind the building or far off in the city", () => {
  assert.equal(seen(-260, 560, 0), false);
  assert.equal(seen(1500, -900, 0), false);
});
