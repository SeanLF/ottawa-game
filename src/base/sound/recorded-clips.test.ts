import assert from "node:assert/strict";
import test from "node:test";

const SAMPLES = 5_000_000,
  MISSING = "shotgun-far-1",
  WHISTLE = "train-whistle-1",
  SECONDS = 4.6,
  IDS = ["pistol-far-1", "pistol-far-2", "rifle-far-1", "rifle-far-2", "fast-far-1", "fast-far-2"];

const setup = async (
  t: { mock: { method: (o: object, k: string, f: (...a: never[]) => unknown) => void } },
  seconds = SAMPLES / 44100,
) => {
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
          duration: seconds,
          getChannelData: () => ({ length: SAMPLES }),
        };
      }
    },
  });
  t.mock.method(globalThis, "fetch", async (url: string) => {
    fetched.set(url, (fetched.get(url) ?? 0) + 1);
    return { ok: !url.includes(MISSING), status: 404, arrayBuffer: async () => new Int32Array([SAMPLES]).buffer };
  });
  const clips = await import(`./recorded-clips.ts?${Math.random()}`);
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

test("the clip unused for longest is let go, comes back by being looked for, and a missing file is asked for once", async (t) => {
  const { clips, fetched, settle, advance } = await setup(t as never);
  t.mock.method(console, "warn", () => undefined);
  for (const id of IDS) {
    advance(21_000);
    clips.bring([id]);
    await settle();
  }
  assert.equal(clips.waveOf(IDS[0]), null);
  await settle();
  assert.ok(clips.waveOf(IDS[0]));
  assert.ok(clips.waveOf(IDS[5]));
  for (let k = 0; k < 5; k += 1) {
    clips.bring([MISSING]);
    clips.waveOf(MISSING);
    await settle();
  }
  assert.deepEqual(
    [IDS[0], IDS[5], MISSING].map((id) => [...fetched].find(([url]) => url.includes(id))?.[1]),
    [2, 1, 1],
  );
});

test("a short single sound is there at once however long ago it was heard, a short loop may go", async (t) => {
  const { clips, settle, advance } = await setup(t as never, SECONDS);
  for (const id of [WHISTLE, "crickets-1", ...IDS]) {
    advance(21_000);
    clips.bring([id]);
    await settle();
  }
  assert.ok(clips.waveOf(WHISTLE));
  assert.equal(clips.waveOf("crickets-1"), null);
});
