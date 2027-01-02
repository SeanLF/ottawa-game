import assert from "node:assert/strict";
import { test } from "node:test";
import { type Fate, type Note, outbox } from "./note-outbox.ts";

const note = (id: string): Note => ({
  id,
  jpeg: null,
  value: {
    text: id,
    x: 0,
    y: 0,
    z: 0,
    on: "ground",
    eye: { x: 0, y: 0, look: 0, tilt: 0, lift: 0 },
    world: "today",
    month: 7,
    hour: 12,
  },
});
const desk = (kept: Note[] = []) => {
  const door = { fate: "sent" as Fate, got: [] as string[], kept };
  return {
    door,
    box: outbox({
      send: async (n) => {
        if (door.fate === "sent") door.got.push(n.id);
        return door.fate;
      },
      read: () => door.kept,
      write: (n) => {
        door.kept = n;
      },
    }),
  };
};
const none = () => false;
test("a note the door does not take is kept, survives a reload and goes out once, in order", async () => {
  const { door, box } = desk();
  door.fate = "away";
  assert.equal(await box.post(note("a")), "away");
  assert.equal(await box.post(note("b")), "away");
  door.fate = "refused";
  await box.flush(none);
  assert.deepEqual([door.got, box.get().notes.map((n) => n.id), box.get().fate], [[], ["a", "b"], "refused"]);
  const later = desk(door.kept);
  await Promise.all([later.box.flush(none), later.box.flush(none)]);
  assert.deepEqual([later.door.got, later.door.kept, later.box.get().fate], [["a", "b"], [], "sent"]);
});
test("a note that is refused stays with its writer, and only there", async () => {
  const { door, box } = desk();
  door.fate = "refused";
  assert.equal(await box.post(note("a")), "refused");
  assert.deepEqual([box.get().notes, door.kept], [[], []]);
});
test("a note that did arrive, though its answer was lost, is not sent twice", async () => {
  const { door, box } = desk([note("a"), note("b")]);
  await box.flush((id) => id === "a");
  assert.deepEqual([door.got, box.get().notes], [["b"], []]);
});
