import { ease } from "../chrome/ease.ts";
import { frames, type Frame } from "./frames.ts";
import { tunes } from "./out.ts";
import { pour as air } from "./pour.ts";

export type End = (() => void) & { update: () => void };
const START = 2,
  AHEAD = 10,
  TICK = 25;
/** Tests a fresh element, never the one that is playing. An iPhone says 0.5 at first and goes back to 1 after 4 ms, so it is asked again later. */
const SETTLES = 60;
export const keepsVolume = async (own: Pick<HTMLAudioElement, "volume"> = new Audio()): Promise<boolean> => {
  own.volume = 0.5;
  await new Promise((go) => {
    setTimeout(go, SETTLES);
  });
  return Math.abs(own.volume - 0.5) < 0.01;
};
export const canDecode = async (
  kept: boolean,
  config: AudioDecoderConfig,
  decoder: Pick<typeof AudioDecoder, "isConfigSupported"> | undefined = globalThis.AudioDecoder,
): Promise<boolean> => {
  if (kept || !decoder) return false;
  try {
    return (await decoder.isConfigSupported(config)).supported === true;
  } catch {
    return false;
  }
};
/** Decodes the air into the music graph, with a bounded lead and a fresh clock after starvation. */
export const decoded = async (
  ctx: AudioContext,
  address: string,
  much: () => number,
  lost: () => void,
  unwanted: AbortSignal,
  wait: number,
): Promise<End> => {
  const off = new AbortController(),
    gain = ctx.createGain(),
    sources = new Set<AudioBufferSourceNode>(),
    pending: AudioBuffer[] = [];
  let decoder: AudioDecoder | undefined,
    reader: ReadableStreamDefaultReader<Uint8Array> | undefined,
    queued = 0,
    clock = 0,
    first = Infinity,
    playing = false,
    begun = false,
    stopped = false,
    level = NaN,
    stamp = 0;
  let ok: (end: End) => void, no: (error: unknown) => void;
  const ready = new Promise<End>((yes, reject) => {
    ok = yes;
    no = reject;
  });
  const update = (): void => {
    if (stopped) return;
    const next = much();
    if (next !== level) {
      level = next;
      gain.gain.setTargetAtTime(next, ctx.currentTime, 0.1);
    }
  };
  gain.gain.value = much();
  gain.connect(tunes(ctx));
  const still = ease.on(update);
  let wake: (() => void) | undefined;
  const abort = (): void => {
    fail(new Error("no answer"));
  };
  const end: End = Object.assign(
    () => {
      if (stopped) return;
      stopped = true;
      clearTimeout(late);
      clearInterval(beat);
      unwanted.removeEventListener("abort", abort);
      off.abort();
      void reader?.cancel().catch(() => {});
      if (decoder && decoder.state !== "closed") decoder.close();
      for (const source of sources) {
        source.onended = null;
        source.stop();
        source.disconnect();
      }
      sources.clear();
      pending.length = 0;
      gain.disconnect();
      still();
      wake?.();
      no(new Error("no answer"));
    },
    { update },
  );
  const fail = (error: unknown): void => {
    if (stopped) return;
    no(error);
    end();
    if (begun && !unwanted.aborted) lost();
  };
  const pump = (): void => {
    if (stopped || ctx.state !== "running") return;
    if (playing && clock <= ctx.currentTime) playing = false;
    if (!playing) {
      if (queued < START) return;
      clock = ctx.currentTime + 0.05;
      first = Math.min(first, clock);
      playing = true;
    }
    while (pending.length) {
      const buffer = pending.shift()!,
        source = ctx.createBufferSource();
      queued -= buffer.duration;
      source.buffer = buffer;
      source.connect(gain);
      sources.add(source);
      source.onended = () => {
        sources.delete(source);
        source.disconnect();
      };
      source.start(clock);
      clock += buffer.duration;
    }
    if (!begun && ctx.currentTime >= first) {
      begun = true;
      clearTimeout(late);
      ok(end);
    }
  };
  const beat = setInterval(() => {
      try {
        pump();
        wake?.();
      } catch (e) {
        fail(e);
      }
    }, TICK),
    late = setTimeout(() => {
      fail(new Error("no answer"));
    }, wait);
  const room = async (): Promise<void> => {
    while (
      !stopped &&
      (ctx.state !== "running" ||
        Math.max(0, clock - ctx.currentTime) + queued >= AHEAD ||
        (decoder?.decodeQueueSize ?? 0) > 0)
    )
      await new Promise<void>((yes) => {
        wake = yes;
      });
    wake = undefined;
    if (stopped) throw new Error("no answer");
  };
  const output = (data: AudioData): void => {
    try {
      if (stopped) return;
      const buffer = ctx.createBuffer(data.numberOfChannels, data.numberOfFrames, data.sampleRate);
      for (let planeIndex = 0; planeIndex < data.numberOfChannels; planeIndex++)
        data.copyTo(buffer.getChannelData(planeIndex), { planeIndex, format: "f32-planar" });
      pending.push(buffer);
      queued += buffer.duration;
      pump();
    } catch (e) {
      fail(e);
    } finally {
      data.close();
    }
  };
  const pour = async (): Promise<void> => {
    reader = (await air(address, off.signal)).body.getReader();
    let rest: Uint8Array = new Uint8Array();
    for (;;) {
      await room();
      const { value, done } = await reader.read();
      if (done) throw new Error("no answer");
      const bytes = new Uint8Array(rest.length + value.length);
      bytes.set(rest);
      bytes.set(value, rest.length);
      const split = frames(bytes);
      rest = split.rest;
      for (const frame of split.whole) {
        await room();
        if (!decoder) {
          const { codec, sampleRate, numberOfChannels } = frame,
            config = { codec, sampleRate, numberOfChannels };
          if (!(await canDecode(false, config))) throw new Error("unsupported radio codec");
          if (stopped) return;
          decoder = new AudioDecoder({ output, error: fail });
          decoder.ondequeue = () => {
            wake?.();
          };
          decoder.configure(config);
        }
        send(frame);
      }
    }
  };
  const send = (frame: Frame): void => {
    decoder!.decode(new EncodedAudioChunk({ type: "key", timestamp: Math.round(stamp), data: frame.data }));
    stamp += (frame.samples / frame.sampleRate) * 1e6;
  };
  unwanted.addEventListener("abort", abort, { once: true });
  if (unwanted.aborted) abort();
  else void pour().catch(fail);
  return ready;
};
