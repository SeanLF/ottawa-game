export interface Frame {
  data: Uint8Array;
  codec: string;
  sampleRate: number;
  numberOfChannels: number;
  samples: number;
}
interface Header extends Omit<Frame, "data"> {
  size: number;
}
const rates = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
const high = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  low = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const header = (b: Uint8Array, at: number): Header | null => {
  if (b[at] !== 255 || at + 7 > b.length) return null;
  const a = b[at + 1],
    c = b[at + 2],
    d = b[at + 3];
  if ((a & 0xf6) === 0xf0) {
    const sampleRate = rates[(c >> 2) & 15],
      numberOfChannels = ((c & 1) << 2) | (d >> 6),
      size = ((d & 3) << 11) | (b[at + 4] << 3) | (b[at + 5] >> 5);
    if (!sampleRate || !numberOfChannels || size < (a & 1 ? 7 : 9)) return null;
    return {
      codec: `mp4a.40.${(c >> 6) + 1}`,
      sampleRate,
      numberOfChannels,
      size,
      samples: 1024 * ((b[at + 6] & 3) + 1),
    };
  }
  const version = (a >> 3) & 3,
    index = c >> 4,
    frequency = (c >> 2) & 3;
  if ((a & 0xe6) !== 0xe2 || version === 1 || !index || index === 15 || frequency === 3 || (d & 3) === 2) return null;
  const sampleRate = [44100, 48000, 32000][frequency] / (version === 3 ? 1 : version === 2 ? 2 : 4),
    samples = version === 3 ? 1152 : 576;
  return {
    codec: "mp3",
    sampleRate,
    numberOfChannels: d >> 6 === 3 ? 1 : 2,
    samples,
    size: Math.floor(((samples / 8) * (version === 3 ? high : low)[index] * 1000) / sampleRate) + ((c >> 1) & 1),
  };
};
/** Keeps the last frame until the following header confirms its boundary. */
export const frames = (bytes: Uint8Array): { whole: Frame[]; rest: Uint8Array } => {
  const whole: Frame[] = [];
  let at = 0;
  while (at + 7 <= bytes.length) {
    const one = header(bytes, at);
    if (!one) {
      at += 1;
      continue;
    }
    if (at + one.size + 7 > bytes.length) break;
    const next = header(bytes, at + one.size);
    if (
      !next ||
      next.codec !== one.codec ||
      next.sampleRate !== one.sampleRate ||
      next.numberOfChannels !== one.numberOfChannels
    ) {
      at += 1;
      continue;
    }
    const { size, ...shape } = one;
    whole.push({ ...shape, data: bytes.slice(at, at + size) });
    at += size;
  }
  return { whole, rest: bytes.slice(at) };
};
