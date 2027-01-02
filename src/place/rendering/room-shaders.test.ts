import assert from "node:assert/strict";
import test from "node:test";
import { inTurn, together } from "./room-shaders.ts";

const building = () => {
  let ends = (): void => {},
    fails = (_: Error): void => {};
  const work = new Promise<void>((yes, no) => {
    ends = yes;
    fails = no;
  });
  return { work, ends: () => ends(), fails: (why: Error) => fails(why) };
};
const settled = async (work: Promise<unknown>): Promise<boolean> => {
  let done = false;
  const mark = (): void => {
    done = true;
  };
  work.then(mark, mark);
  await new Promise((later) => setImmediate(later));
  return done;
};

test("the doorway's shaders are asked for while those of the room are still being built", async () => {
  const asked: string[] = [],
    room = building(),
    doorway = building();
  const both = together(
    () => {
      asked.push("room");
      return room.work;
    },
    () => {
      asked.push("doorway");
      return doorway.work;
    },
  );
  await Promise.resolve();
  assert.deepEqual(asked, ["room", "doorway"]);
  room.ends();
  assert.equal(await settled(both), false);
  doorway.ends();
  await both;
});
test("a failure is told only when nothing is being built any more", async () => {
  const room = building(),
    doorway = building(),
    both = together(
      () => room.work,
      () => doorway.work,
    );
  room.fails(new Error("no wall"));
  assert.equal(await settled(both), false);
  doorway.ends();
  await assert.rejects(both, /no wall/);
});

test("what shaders are being built for is let go only when they are built or have failed", async () => {
  const turns = inTurn(),
    told: string[] = [],
    hall = building(),
    shop = building(),
    first = turns.next(() => hall.work);
  turns.after(() => {
    told.push("the hall's target is gone");
  });
  const second = turns.next(() => {
    told.push("the shop begins");
    return shop.work;
  });
  assert.equal(await settled(first), false);
  assert.deepEqual(told, []);
  hall.fails(new Error("no wall"));
  await assert.rejects(first, /no wall/);
  await settled(second);
  assert.deepEqual(told, ["the hall's target is gone", "the shop begins"]);
  shop.ends();
  await second;
});
