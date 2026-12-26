import assert from "node:assert/strict";
import { test } from "node:test";
import { asks, issueOf, REPO, type Spot } from "./issue.ts";

const spot: Spot = { place: "Sparks Street & O'Connor", city: "Today", month: "January", hour: 9.6, x: -102.4, y: 88.6, link: "https://example.com/?x=-102.4&y=88.6" };
test("the issue names the place, the city and the time, and nothing is lost on the way", () => {
  const url = new URL(issueOf("https://github.com/someone/somewhere", spot)), body = url.searchParams.get("body") ?? "";
  assert.equal(url.origin + url.pathname, "https://github.com/someone/somewhere/issues/new");
  assert.equal(url.searchParams.get("title"), "Sparks Street & O'Connor: ");
  for (const line of ["Place: Sparks Street & O'Connor (-102, 89)", "City: Today", "Time: January, 09:36", "Link: https://example.com/?x=-102.4&y=88.6"]) assert.ok(body.split("\n").includes(line), line);
});
test("the clock stays inside the day", () => { for (const [hour, says] of [[0, "00:00"], [23.999, "23:59"], [24, "00:00"]] as const) assert.match(new URL(issueOf("https://github.com/a/b", { ...spot, hour })).searchParams.get("body") ?? "", new RegExp(`January, ${says}`)); });
test("a street without a name is Ottawa", () => { assert.equal(new URL(issueOf("https://github.com/a/b", { ...spot, place: "" })).searchParams.get("title"), "Ottawa: "); });
test("the page of the notes server always lets him ask", () => { assert.equal(REPO, ""); assert.equal(asks, true); });
