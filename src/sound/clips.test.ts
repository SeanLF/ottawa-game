import assert from "node:assert/strict";
import test from "node:test";

const SAMPLES = 5_000_000,
  BYTES = SAMPLES * 4,
  BUDGET = 96 * 1024 * 1024,
  IDS = ["pistol-far-1", "pistol-far-2", "rifle-far-1", "rifle-far-2", "fast-far-1", "fast-far-2"];

const setup = async (t: { mock: { method: (o: object, k: string, f: () => number) => void } }) => {
  let now = 0;
  const fetched = new Map<string, number>();
  t.mock.method(performance, "now", () => now);
  Object.defineProperty(globalThis, "OfflineAudioContext", {
    configurable: true,
    value: class {
      async decodeAudioData() {
        return {
          length: SAMPLES,
          numberOfChannels: 1,
          sampleRate: 44100,
          duration: SAMPLES / 44100,
          getChannelData: () => ({ length: SAMPLES }),
        };
      }
    },
  });
  t.mock.method(globalThis, "fetch", async (url: string) => {
    fetched.set(url, (fetched.get(url) ?? 0) + 1);
    return { ok: true, arrayBuffer: async () => new Int32Array([SAMPLES]).buffer };
  });
  const clips = await import(`./clips.ts?${Math.random()}`);
  const settle = async () => {
    await new Promise((r) => setTimeout(r, 0));
  };
  return {
    clips,
    fetched,
    settle,
    advance: (ms: number) => {
      now += ms;
    },
  };
};

test("every clip brought in stays within the budget and lets go of one that was let go and sounds again when wanted", async (t) => {
  const { clips, fetched, settle, advance } = await setup(t as never);
  for (const id of IDS) {
    advance(21_000);
    clips.bring([id]);
    await settle();
    const holding = IDS.map((one) => clips.waveOf(one)).filter(Boolean).length;
    assert.ok(holding * BYTES <= BUDGET, `${holding} clips held, ${holding * BYTES} bytes`);
  }
  const first = IDS[0];
  assert.equal(clips.waveOf(first), null);
  const before = [...fetched.values()].reduce((a, b) => a + b, 0);
  advance(21_000);
  clips.bring([first]);
  await settle();
  assert.ok(clips.waveOf(first));
  assert.ok([...fetched.values()].reduce((a, b) => a + b, 0) > before);
});
