export interface Mark {
  kind: number;
  wide: number;
  from: number;
  say: number;
  at: [x: number, y: number][];
}
export const unpack = (text: string): Mark[] => {
  const raw = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
    v = new Int16Array(raw.buffer),
    out: Mark[] = [];
  for (let k = 0; k < v.length; ) {
    const [kind, wide, from, say, n] = v.subarray(k, k + 5);
    out.push({
      kind,
      wide: wide / 100,
      from: from / 100,
      say,
      at: Array.from({ length: n }, (_, q) => [v[k + 5 + q * 2] / 100, v[k + 6 + q * 2] / 100]),
    });
    k += 5 + n * 2;
  }
  return out;
};
