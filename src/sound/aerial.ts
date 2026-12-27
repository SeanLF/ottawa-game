import { ease } from "../chrome/ease.ts";
import { beside, strength } from "./out.ts";

/** Seconds of the past that are kept, and milliseconds until a station has to play. */
const KEEPS = 30, WAIT = 9000, /** Fainter than this it only has to be out of the way. */ FAINT = 0.05;
const once = (of: EventTarget, name: string): Promise<void> => new Promise((ok, no) => { of.addEventListener(name, () => ok(), { once: true }); of.addEventListener("error", () => no(new Error(`${name} failed`)), { once: true }); });
/** An iPhone keeps the strength of a player for its own buttons and forgets what a page asks for. It does fall silent when told, so there whatever should be faint is silent. */
export const sound = (own: Pick<HTMLAudioElement, "volume" | "muted">, much: number): void => {
  own.volume = Math.min(1, much);
  own.muted = much < FAINT && Math.abs(own.volume - Math.min(1, much)) > 0.01;
};
/** Plays a stream without an end in an element of its own. Safari plays such a stream only when it is handed over piece by piece, and in the sound graph of the game it stays silent there: so its strength is set here, by hand. Gives back what ends it. */
export const aired = async (own: HTMLAudioElement, address: string, much: () => number, lost: () => void, unwanted?: AbortSignal): Promise<() => void> => {
  const Source = (globalThis as { ManagedMediaSource?: typeof MediaSource }).ManagedMediaSource ?? MediaSource, source = new Source(), url = URL.createObjectURL(source), off = new AbortController(), late = setTimeout(() => off.abort(), WAIT);
  unwanted?.addEventListener("abort", () => { off.abort(); });
  let door = 1;
  const sets = (): void => { sound(own, strength(ease.get().loud) * much() * door); if (own.paused && !own.muted && own.currentTime > 0) own.play().catch(() => {}); }, heard = (share: number): void => { door = share; sets(); }, still = ease.on(sets);
  const end = (): void => { clearTimeout(late); off.abort(); beside.delete(heard); still(); own.pause(); own.removeAttribute("src"); own.load(); URL.revokeObjectURL(url); };
  try {
    beside.add(heard);
    sets();
    own.disableRemotePlayback = true;
    const open = once(source, "sourceopen"), aborted = new Promise<never>((_, no) => { off.signal.addEventListener("abort", () => no(new Error("no answer"))); });
    aborted.catch(() => {});
    own.src = url;
    const plays = own.play(), r = await fetch(address, { signal: off.signal, referrerPolicy: "no-referrer" });
    plays.catch(() => {});
    if (!r.ok || !r.body) throw new Error(`${address} ${r.status}`);
    await Promise.race([open, aborted]);
    const buffer = source.addSourceBuffer((r.headers.get("content-type") ?? "audio/mpeg").replace("audio/aacp", "audio/aac")), pieces = r.body.getReader();
    const pours = async (): Promise<void> => {
      for (;;) {
        const { value, done } = await pieces.read();
        if (done) return;
        const poured = once(buffer, "updateend");
        buffer.appendBuffer(value);
        await poured;
        const from = buffer.buffered.length ? buffer.buffered.start(0) : 0;
        if (own.currentTime - from > KEEPS * 2) { const gone = once(buffer, "updateend"); buffer.remove(from, own.currentTime - KEEPS); await gone; }
      }
    };
    void pours().catch((e: unknown) => { if (!off.signal.aborted) console.warn("the radio stopped", String(e)); }).finally(() => { if (!off.signal.aborted) lost(); });
    await Promise.race([plays, aborted]);
    clearTimeout(late);
    return end;
  } catch (e) { end(); throw e; }
};
