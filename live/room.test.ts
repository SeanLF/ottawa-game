import assert from "node:assert/strict";
import { test } from "node:test";
import { callAll, countOf, isNews, tellAll } from "./room.ts";

const line = (readyState = 1) => {
  const heard: string[] = [];
  return {
    readyState,
    heard,
    send: (s: string) => {
      heard.push(s);
    },
  };
};
test("who is leaving is neither counted nor told", () => {
  const a = line(),
    b = line(),
    gone = line(3);
  assert.equal(countOf([a, b, gone], b), 1);
  tellAll([a, b, gone], b);
  assert.deepEqual([a.heard, b.heard, gone.heard], [["1"], [], []]);
});
test("a broken line does not keep the others from hearing it", () => {
  const bad = {
      readyState: 1,
      send: () => {
        throw new Error("gone");
      },
    },
    good = line();
  tellAll([bad, good]);
  assert.deepEqual(good.heard, ["2"]);
});
test("a new version is called out to every open page, once", () => {
  const a = line(),
    gone = line(3);
  callAll([a, gone]);
  assert.deepEqual([a.heard, gone.heard], [["new"], []]);
  assert.deepEqual(
    [isNews("b", "a"), isNews("b", undefined), isNews("b", "b"), isNews("dev", "b")],
    [true, true, false, false],
  );
});
