/** Milliseconds until a list is read again that had nothing new. */
const AGAIN = 3000,
  /** So many pieces of the past he starts with: 20 s of sound in hand. */ BEHIND = 2;
export const listed = (address: string): boolean => new URL(address, "https://here.invalid").pathname.endsWith(".m3u8");
/** The pieces of a list with their numbers, the oldest first. */
export const piecesOf = (list: string, address: string): { n: number; url: string }[] => {
  const from = Number(/#EXT-X-MEDIA-SEQUENCE:(\d+)/.exec(list)?.[1] ?? 0);
  return list
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l, k) => ({ n: from + k, url: new URL(l, address).href }));
};
/** A piece begins with a note about its time, and between two pieces it would cost the last frame. */
export const bare = (piece: Uint8Array): Uint8Array =>
  piece[0] === 0x49 && piece[1] === 0x44 && piece[2] === 0x33
    ? piece.subarray(10 + ((piece[6] << 21) | (piece[7] << 14) | (piece[8] << 7) | piece[9]))
    : piece;
const asks = async (address: string, signal: AbortSignal): Promise<Response> => {
  const r = await fetch(address, { signal, referrerPolicy: "no-referrer" });
  if (!r.ok || !r.body) throw new Error(`${address} ${r.status}`);
  return r;
};
const rests = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((ok, no) => {
    const late = setTimeout(ok, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(late);
        no(new Error("no answer"));
      },
      { once: true },
    );
  });
/** The air of a station as one stream without an end, also where it comes as a list of pieces: CBC cuts every browser off after 32,768 bytes of its plain stream. */
export const pour = async (
  address: string,
  signal: AbortSignal,
): Promise<{ type: string; body: ReadableStream<Uint8Array> }> => {
  const first = await asks(address, signal);
  if (!listed(address))
    return { type: first.headers?.get("content-type") ?? "audio/mpeg", body: first.body as ReadableStream<Uint8Array> };
  let due = piecesOf(await first.text(), address).slice(-BEHIND),
    last = -1;
  const body = new ReadableStream<Uint8Array>(
    {
      pull: async (into) => {
        while (!due.length) {
          due = piecesOf(await (await asks(address, signal)).text(), address).filter(({ n }) => n > last);
          if (!due.length) await rests(AGAIN, signal);
        }
        const [{ n, url }] = due;
        due = due.slice(1);
        last = n;
        into.enqueue(bare(new Uint8Array(await (await asks(url, signal)).arrayBuffer())));
      },
    },
    { highWaterMark: 1 },
  );
  return { type: "audio/aac", body };
};
