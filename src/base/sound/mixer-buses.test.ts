import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { ease } from "../core/accessibility-settings.ts";
import * as output from "./mixer-buses.ts";

test("no sound goes round the volume slider", () => {
  const src = new URL("../../", import.meta.url),
    past = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !f.startsWith("base/sound/mixer-buses"))
      .filter((f) => readFileSync(new URL(f, src), "utf8").includes(".destination"));
  assert.deepEqual(past, []);
});

type Target = [number, number, number];
const context = () => {
  const destination = {},
    c = {
      currentTime: 0,
      destination,
      createGain: () => {
        const targets: Target[] = [],
          gain = {
            value: 1,
            targets,
            setTargetAtTime: (...args: Target) => {
              targets.push(args);
            },
            setValueAtTime: () => {},
            cancelScheduledValues: (at: number) => {
              while (targets.length && targets.at(-1)![1] >= at) targets.pop();
            },
          };
        return {
          gain,
          to: null as unknown,
          connect(to: unknown) {
            this.to = to;
            return to;
          },
        };
      },
    };
  return {
    c,
    audio: c as unknown as BaseAudioContext,
    node: (n: AudioNode) => n as unknown as ReturnType<typeof c.createGain>,
  };
};

test("mute silences the graph, the voices and the radio, then restores the same levels", (t) => {
  let now = performance.now();
  t.mock.method(performance, "now", () => now);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const glide = () => {
    for (let n = 0; n < 110; n++) {
      now += 16;
      t.mock.timers.tick(16);
    }
  };
  ease.set({ loud: 0.5, music: 0.4, voices: 0.6 });
  const { audio, c, node } = context(),
    all = node(output.above(audio)),
    voice = node(output.voices(audio));
  assert.equal(all.gain.value, 0.25);
  assert.equal(voice.to, all);
  const shares: number[] = [],
    tell = (share: number) => {
      shares.push(share);
    },
    late: number[] = [],
    joins = (share: number) => {
      late.push(share);
    };
  output.beside.add(tell);
  assert.equal(shares.at(-1), 1);
  ease.set({ mute: true });
  output.beside.add(joins);
  assert.equal(late.at(-1), 0);
  assert.equal(all.gain.targets.at(-1)?.[0], 0);
  assert.equal(node(output.above(context().audio)).gain.value, 0);
  glide();
  assert.ok(shares.some((share) => share > 0 && share < 1));
  assert.equal(shares.at(-1), 0);
  c.currentTime = 1;
  ease.set({ mute: false });
  glide();
  assert.equal(shares.at(-1), 1);
  assert.equal(all.gain.targets.at(-1)?.[0], 0.25);
  assert.deepEqual([ease.get().loud, ease.get().music, ease.get().voices], [0.5, 0.4, 0.6]);
  output.beside.delete(tell);
  output.beside.delete(joins);
  ease.set({ loud: 1, music: 0.5, voices: 1 });
});

test("the voices slider only changes the recorded voice gain and zero voices do not dip", () => {
  const { audio, node } = context(),
    city = node(output.out(audio)),
    music = node(output.tunes(audio)),
    all = node(output.above(audio)),
    voice = node(output.voices(audio));
  ease.set({ voices: 0 });
  output.dips(1);
  assert.equal(voice.gain.targets.at(-1)?.[0], 0);
  for (const bus of [city, music, all]) assert.deepEqual(bus.gain.targets, []);
  ease.set({ voices: 1 });
});

test("two dips join and the city and music only return after the longer dip", () => {
  const { audio, c, node } = context(),
    city = node(output.out(audio)),
    music = node(output.tunes(audio));
  const first = output.dips(2);
  c.currentTime = 1;
  const second = output.dips(3);
  for (const bus of [city, music]) {
    assert.deepEqual(
      bus.gain.targets.map(([gain]) => gain),
      [0.35, 0.35, 1],
    );
    assert.ok(Math.abs(bus.gain.targets.at(-1)![1] - 4) < 0.05);
  }
  first();
  second();
});
