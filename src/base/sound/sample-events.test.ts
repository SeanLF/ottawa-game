import assert from "node:assert/strict";
import { test } from "node:test";

const SAMPLES = 5_000_000,
  SPEECH = ["said-bat", "said-ballroom", "said-timber", "said-tabaret", "said-lookout", "said-note"];
const param = { cancelScheduledValues: () => {}, setTargetAtTime: () => {} },
  node = () => {
    const one = {
      gain: param,
      frequency: param,
      pan: param,
      playbackRate: param,
      connect: (to: object) => to,
      start: () => {},
      stop: () => {},
    };
    return one;
  },
  context: AudioContext = Object.assign(Object.create(null), {
    currentTime: 0,
    createBiquadFilter: node,
    createGain: node,
    createStereoPanner: node,
    createBufferSource: node,
  }),
  door: AudioNode = Object.create(null);

test("a loop nobody hears lets its recording go, one that is heard keeps it", async (t) => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  Object.assign(globalThis, {
    location: { search: "?still" },
    OfflineAudioContext: class {
      decodeAudioData = async () => ({
        length: SAMPLES,
        numberOfChannels: 1,
        sampleRate: 44100,
        duration: SAMPLES / 44100,
        getChannelData: () => ({ length: 0 }),
      });
    },
  });
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }));
  const clips = await import("./recorded-clips.ts"),
    { recorded } = await import("./sample-events.ts"),
    { tunes } = await import("../../life/parades/parade-music.ts"),
    { pieces } = await import("../../life/parades/marcher-roles.ts"),
    band = tunes(),
    real = recorded({ play: (job) => job(context), into: () => door }),
    [hushed, heard] = [real.runs("crickets"), real.runs("rain")],
    settle = () => new Promise((done) => setTimeout(done, 0));
  clips.bring(["crickets-1", "rain-1", pieces[0].clip]);
  await settle();
  hushed(1);
  for (const id of SPEECH) {
    now += 21_000;
    hushed(0);
    band(pieces, { piece: 0, into: 0, plays: false }, { left: 0, far: 0 });
    heard(1);
    clips.bring([id]);
    await settle();
  }
  assert.ok(clips.waveOf("rain-1"));
  for (const id of ["crickets-1", pieces[0].clip]) assert.equal(clips.waveOf(id), null);
});
