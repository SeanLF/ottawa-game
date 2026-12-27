import assert from "node:assert/strict";
import { test } from "node:test";
import { ease } from "../chrome/ease.ts";
import { aired } from "./aerial.ts";
import { canDecode, decoded, keepsVolume } from "./decoded.ts";
import { frames } from "./frames.ts";
import { beside } from "./out.ts";

const join = (...all: Uint8Array[]): Uint8Array => new Uint8Array(Buffer.concat(all));
const mp3 = (): Uint8Array => {
  const b = new Uint8Array(417);
  b.set([255, 251, 144, 0]);
  return b;
};
const adts = (crc = false): Uint8Array => {
  const b = new Uint8Array(100);
  b.set([255, crc ? 248 : 241, 80, 128, 12, 159, 252]);
  return b;
};
for (const [name, make, codec] of [
  ["mp3", mp3, "mp3"],
  ["ADTS", adts, "mp4a.40.2"],
] as const) {
  test(`${name} resynchronises mid-frame and keeps headers split at every byte`, () => {
    const a = make(),
      b = make(),
      c = make(),
      input = join(a.slice(30), b, c);
    for (let cut = 1; cut < input.length; cut++) {
      const first = frames(input.slice(0, cut)),
        next = frames(join(first.rest, input.slice(cut))),
        all = [...first.whole, ...next.whole];
      assert.equal(all.length, 1, String(cut));
      assert.equal(all[0].codec, codec);
      assert.deepEqual(all[0].data, b);
      assert.deepEqual(next.rest, c);
    }
  });
  test(`${name} ignores an unconfirmed sync in the initial payload and a sync inside a whole frame`, () => {
    const a = make(),
      b = make();
    a.set(make().slice(0, 7), 40);
    b.set(make().slice(0, 7), 50);
    const split = frames(join(a.slice(20), b, make(), make()));
    assert.equal(split.whole.length, 2);
    assert.deepEqual(split.whole[0].data, b);
  });
}
test("ADTS retains CRC headers and identifies low-rate AAC without inventing an SBR profile", () => {
  const crc = adts(true),
    low = adts();
  low[2] = 92;
  assert.deepEqual(frames(join(crc, crc)).whole[0].data, crc);
  const frame = frames(join(low, low)).whole[0];
  assert.equal(frame.sampleRate, 22050);
  assert.equal(frame.codec, "mp4a.40.2");
});
test("invalid and incomplete headers stay bounded or are skipped", () => {
  const junk = new Uint8Array(20000).fill(255),
    split = frames(junk);
  assert.equal(split.whole.length, 0);
  assert.equal(split.rest.length, 6);
  const free = mp3();
  free[2] = 0;
  assert.equal(frames(join(free, free)).whole.length, 0);
});
test("only an element that forgets volume and a supported decoder choose the graph", async () => {
  let said = 1;
  /** As measured on an iPhone 15 Pro: it says what it was told, and 4 ms later 1 again. */
  const phone = {
      get volume() {
        return said;
      },
      set volume(v: number) {
        said = v;
        setTimeout(() => {
          said = 1;
        }, 4);
      },
    },
    desktop = { volume: 1 },
    config = { codec: "mp3", sampleRate: 44100, numberOfChannels: 2 };
  let probes = 0;
  const yes = {
    isConfigSupported: async () => {
      probes++;
      return { supported: true, config };
    },
  };
  assert.equal(await keepsVolume(phone), false);
  assert.equal(await keepsVolume(desktop), true);
  assert.equal(await canDecode(true, config, yes), false);
  assert.equal(probes, 0);
  assert.equal(await canDecode(false, config, yes), true);
  assert.equal(probes, 1);
  assert.equal(await canDecode(false, config), false);
  assert.equal(
    await canDecode(false, config, { isConfigSupported: async () => ({ supported: false, config }) }),
    false,
  );
  assert.equal(
    await canDecode(false, config, {
      isConfigSupported: async () => {
        throw new Error("unsupported");
      },
    }),
    false,
  );
});

test("decoded gain follows 0.2, 0.6, ease and ducking; master is applied once; end releases everything", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const nodes: {
      gain?: { value: number; targets: number[]; setTargetAtTime: (n: number) => void };
      next?: unknown;
      disconnected?: boolean;
    }[] = [],
    starts: number[] = [],
    received: number[] = [];
  let currentTime = 0,
    closed = 0,
    dataClosed = 0,
    stopped = 0,
    aborted = false,
    reads = 0,
    value = 0.2;
  const context = {
    state: "running",
    get currentTime() {
      return currentTime;
    },
    destination: {},
    createGain: () => {
      const node = {
        gain: {
          value: 1,
          targets: [] as number[],
          setTargetAtTime(n: number) {
            this.value = n;
            this.targets.push(n);
          },
        },
        next: undefined as unknown,
        disconnected: false,
        connect(to: unknown) {
          this.next = to;
          return to;
        },
        disconnect() {
          this.disconnected = true;
        },
      };
      nodes.push(node);
      return node;
    },
    createBuffer: (_: number, length: number, rate: number) => ({
      duration: length / rate,
      getChannelData: () => new Float32Array(length),
    }),
    createBufferSource: () => ({
      buffer: null as null | AudioBuffer,
      connect() {},
      disconnect() {},
      start(at: number) {
        starts.push(at);
        received.push(dataClosed + 1);
      },
      stop() {
        stopped++;
      },
      onended: null,
    }),
  };
  class Decoder {
    state = "configured";
    decodeQueueSize = 0;
    ondequeue = null;
    callbacks: { output: (data: unknown) => void };
    static async isConfigSupported(config: AudioDecoderConfig) {
      return { supported: true, config };
    }
    constructor(callbacks: { output: (data: unknown) => void }) {
      this.callbacks = callbacks;
    }
    configure() {}
    decode() {
      this.callbacks.output({
        numberOfChannels: 2,
        numberOfFrames: 1152,
        sampleRate: 44100,
        copyTo() {},
        close() {
          dataClosed++;
        },
      });
    }
    close() {
      this.state = "closed";
      closed++;
    }
  }
  Object.defineProperty(globalThis, "AudioDecoder", { configurable: true, value: Decoder });
  Object.defineProperty(globalThis, "EncodedAudioChunk", {
    configurable: true,
    value: class {
      constructor(_: unknown) {}
    },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "AudioDecoder");
    Reflect.deleteProperty(globalThis, "EncodedAudioChunk");
  });
  t.mock.method(globalThis, "fetch", async (_: unknown, options: RequestInit) => {
    options.signal!.addEventListener("abort", () => {
      aborted = true;
    });
    return {
      ok: true,
      body: new ReadableStream(
        {
          pull(controller) {
            reads++;
            controller.enqueue(join(...Array.from({ length: 100 }, mp3)));
          },
        },
        { highWaterMark: 0 },
      ),
    };
  });
  const before = ease.get(),
    signal = new AbortController();
  ease.set({ loud: 0.5 });
  const promise = decoded(
    context as unknown as AudioContext,
    "fixture",
    () => value,
    () => assert.fail("lost"),
    signal.signal,
    9000,
  );
  const settle = async () => {
    for (let n = 0; n < 1500; n++) await Promise.resolve();
  };
  try {
    await settle();
    currentTime = 0.1;
    t.mock.timers.tick(100);
    await settle();
    const end = await promise;
    assert.ok((received[0] * 1152) / 44100 >= 2);
    assert.ok(starts.length > 70);
    assert.ok(starts.at(-1)! < 10.2);
    for (let n = 1; n < starts.length; n++) assert.ok(Math.abs(starts[n] - starts[n - 1] - 1152 / 44100) < 1e-10);
    assert.equal(nodes[0].gain!.value, 0.2);
    assert.equal(nodes[0].next, nodes[2]);
    assert.equal(nodes[2].next, nodes[3]);
    assert.equal(nodes[3].gain!.value, 0.25);
    assert.equal(nodes[0].gain!.value * nodes[3].gain!.value, 0.05);
    value = 0.6;
    end.update();
    assert.equal(nodes[0].gain!.value, 0.6);
    value = 0.02;
    ease.set({ music: 0.3 });
    assert.equal(nodes[0].gain!.value, 0.02);
    assert.equal(beside.size, 0);
    const firstRun = starts.length;
    currentTime = 12;
    t.mock.timers.tick(25);
    await settle();
    assert.ok(starts.length > firstRun);
    assert.equal(starts[firstRun], 12.05);
    assert.ok(((received[firstRun] - received[firstRun - 1]) * 1152) / 44100 >= 2);
    const count = reads,
      outputs = dataClosed;
    await settle();
    assert.equal(reads, count);
    context.state = "suspended";
    currentTime = 30;
    t.mock.timers.tick(1000);
    await settle();
    assert.equal(reads, count);
    assert.equal(dataClosed, outputs);
    end();
    end();
    await settle();
    assert.equal(closed, 1);
    assert.equal(aborted, true);
    assert.equal(stopped, starts.length);
    assert.equal(nodes[0].disconnected, true);
    const targets = nodes[0].gain!.targets.length;
    ease.set({ music: 0.4 });
    t.mock.timers.tick(20000);
    await settle();
    assert.equal(nodes[0].gain!.targets.length, targets);
    assert.equal(reads, count);
  } finally {
    signal.abort();
    ease.set(before);
  }
});

for (const reason of ["timeout", "abort", "unsupported", "decoder"] as const)
  test(`a ${reason} before first sound rejects and releases the fetch and graph`, async (t) => {
    t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
    let aborted = false,
      disconnected = 0,
      closed = 0;
    const ctx = {
      state: reason === "timeout" ? "suspended" : "running",
      currentTime: 0,
      destination: {},
      createGain: () => ({
        gain: { value: 1, setTargetAtTime() {} },
        connect(to: unknown) {
          return to;
        },
        disconnect() {
          disconnected++;
        },
      }),
    };
    class Decoder {
      state = "configured";
      decodeQueueSize = 0;
      callbacks: { error: (e: Error) => void };
      constructor(callbacks: { error: (e: Error) => void }) {
        this.callbacks = callbacks;
      }
      static async isConfigSupported(config: AudioDecoderConfig) {
        return { supported: reason !== "unsupported", config };
      }
      configure() {}
      decode() {
        if (reason === "decoder") this.callbacks.error(new Error("decoder failed"));
      }
      close() {
        this.state = "closed";
        closed++;
      }
    }
    Object.defineProperty(globalThis, "AudioDecoder", { configurable: true, value: Decoder });
    Object.defineProperty(globalThis, "EncodedAudioChunk", { configurable: true, value: class {} });
    t.after(() => {
      Reflect.deleteProperty(globalThis, "AudioDecoder");
      Reflect.deleteProperty(globalThis, "EncodedAudioChunk");
    });
    t.mock.method(globalThis, "fetch", async (_: unknown, options: RequestInit) => {
      options.signal!.addEventListener("abort", () => {
        aborted = true;
      });
      return {
        ok: true,
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(join(mp3(), mp3()));
          },
        }),
      };
    });
    const drop = new AbortController(),
      promise = decoded(
        ctx as unknown as AudioContext,
        "fixture",
        () => 0.2,
        () => assert.fail("lost before first sound"),
        drop.signal,
        9000,
      );
    const rejected = assert.rejects(
      promise,
      reason === "unsupported" ? /unsupported radio codec/ : reason === "decoder" ? /decoder failed/ : /no answer/,
    );
    for (let n = 0; n < 30; n++) await Promise.resolve();
    if (reason === "timeout") t.mock.timers.tick(9000);
    if (reason === "abort") drop.abort();
    await rejected;
    assert.equal(aborted, true);
    assert.equal(disconnected, 1);
    assert.equal(closed, reason === "decoder" || reason === "abort" ? 1 : 0);
  });

test("on a phone that forgets the volume a failed decoder never reaches the element, which would play at full strength", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  let currentTime = 0,
    requests = 0,
    lost = 0,
    played = 0,
    closed = 0,
    failed: (e: Error) => void = () => {};
  const ctx = {
    state: "running",
    get currentTime() {
      return currentTime;
    },
    destination: {},
    createGain: () => ({
      gain: { value: 1, setTargetAtTime() {} },
      connect(to: unknown) {
        return to;
      },
      disconnect() {},
    }),
    createBuffer: () => ({ duration: 0.1, getChannelData: () => new Float32Array(4410) }),
    createBufferSource: () => ({ connect() {}, disconnect() {}, start() {}, stop() {} }),
  };
  class Decoder {
    state = "configured";
    decodeQueueSize = 0;
    output: (data: unknown) => void;
    constructor(callbacks: { output: (data: unknown) => void; error: (e: Error) => void }) {
      this.output = callbacks.output;
      failed = callbacks.error;
    }
    static async isConfigSupported(config: AudioDecoderConfig) {
      return { supported: true, config };
    }
    configure() {}
    decode() {
      this.output({ numberOfChannels: 2, numberOfFrames: 4410, sampleRate: 44100, copyTo() {}, close() {} });
    }
    close() {
      this.state = "closed";
      closed++;
    }
  }
  for (const [name, value] of Object.entries({
    AudioDecoder: Decoder,
    EncodedAudioChunk: class {},
    Audio: class {
      said = 1;
      get volume() {
        return this.said;
      }
      set volume(v: number) {
        this.said = v;
        setTimeout(() => {
          this.said = 1;
        }, 4);
      }
    },
  })) {
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      Reflect.deleteProperty(globalThis, name);
    });
  }
  t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async () => {
    requests++;
    return {
      ok: true,
      headers: new Headers({ "content-type": "audio/mpeg" }),
      body: new ReadableStream(
        {
          pull(controller) {
            controller.enqueue(join(...Array.from({ length: 100 }, mp3)));
          },
        },
        { highWaterMark: 0 },
      ),
    };
  });
  const own = {
      volume: 1,
      muted: false,
      currentTime: 0,
      paused: false,
      play: async () => {
        played++;
      },
      pause() {},
      removeAttribute() {},
      load() {},
    },
    drop = new AbortController();
  const settle = async () => {
    for (let n = 0; n < 1000; n++) await Promise.resolve();
  };
  const promise = aired(
    own as unknown as HTMLAudioElement,
    "fixture",
    () => 0.2,
    () => {
      lost++;
    },
    drop.signal,
    ctx as unknown as AudioContext,
  );
  await settle();
  t.mock.timers.tick(4);
  t.mock.timers.tick(56);
  await settle();
  currentTime = 0.1;
  t.mock.timers.tick(100);
  await settle();
  const end = await promise;
  assert.equal(requests, 1);
  assert.equal(played, 0);
  failed(new Error("decoder failed"));
  await settle();
  assert.equal(requests, 1);
  assert.equal(played, 0);
  assert.equal(closed, 1);
  assert.equal(lost, 1);
  end();
  assert.equal(lost, 1);
});
