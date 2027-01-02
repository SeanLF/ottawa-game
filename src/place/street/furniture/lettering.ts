import * as THREE from "three";

const WIDE = 1024,
  TALL = 4096,
  ACROSS = 2,
  HIGH = 100,
  ROOM = 14,
  KEEP = 0.88;
export const GRID = new THREE.Vector3(ACROSS, HIGH / TALL, 0),
  NONE = -1;
const SLOTS = ACROSS * Math.floor(TALL / HIGH);
export const LETTERS = { from: 0.2, dark: [0.008, 0.03, 0.1], pale: [0.86, 0.84, 0.77] } as const;
export const shelf = (size: number, draw: (word: string, slot: number) => void) => {
  const at = new Map<string, number>(),
    used = new Map<string, number>(),
    held = new Set<string>();
  let round = 0;
  return {
    next: () => {
      round += 1;
    },
    slot: (word: string, keep = false): number => {
      if (!word) return NONE;
      const had = at.get(word);
      used.set(word, round);
      if (keep) held.add(word);
      if (had !== undefined) return had;
      const old =
        at.size < size
          ? null
          : [...at.keys()]
              .filter((w) => used.get(w) !== round && !held.has(w))
              .sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))[0];
      if (old === undefined) return NONE;
      const slot = old === null ? at.size : (at.get(old) ?? NONE);
      if (old !== null) {
        at.delete(old);
        used.delete(old);
      }
      at.set(word, slot);
      draw(word, slot);
      return slot;
    },
  };
};
export interface Line {
  runs: { text: string; size: number }[];
  middle: number;
  stretch: number;
}
const PLATE = { name: 58, small: 30, tab: 25, middle: 33, tabMiddle: 85, stretch: 1.72, tabStretch: 2.9 },
  ARM = { size: 74, middle: 53, high: 0.42 },
  PLAIN = { size: 62, middle: 53 };
export const SEAM = "\t";
export const layout = (word: string, cell: number = WIDE / ACROSS): Line[] => {
  const said = word.split(SEAM);
  if (said.length === 1) return [{ runs: [{ text: word, size: PLAIN.size }], middle: PLAIN.middle, stretch: 1 }];
  if (said.length === 2)
    return [
      {
        runs: [{ text: said[1], size: ARM.size }],
        middle: ARM.middle,
        stretch: cell / HIGH / (Number(said[0]) / ARM.high),
      },
    ];
  const [before, name, after, tab] = said,
    small = (text: string) => (text ? [{ text, size: PLATE.small }] : []);
  return [
    {
      runs: [...small(before), { text: name, size: PLATE.name }, ...small(after)],
      middle: PLATE.middle,
      stretch: PLATE.stretch,
    },
    ...(tab ? [{ runs: [{ text: tab, size: PLATE.tab }], middle: PLATE.tabMiddle, stretch: PLATE.tabStretch }] : []),
  ];
};
export const page: { value: THREE.Texture | null } = { value: null };
const font = (size: number) => `600 ${size}px system-ui, sans-serif`;
export const printed = (sheet: Uint8Array, rgba: ArrayLike<number>, slot: number): void => {
  const cell = WIDE / ACROSS,
    x = (slot % ACROSS) * cell,
    y = Math.floor(slot / ACROSS) * HIGH;
  for (let v = 0; v < HIGH; v += 1)
    for (let u = 0; u < cell; u += 1) sheet[(y + v) * WIDE + x + u] = rgba[(v * cell + u) * 4];
};
export const ink = () => {
  const cell = WIDE / ACROSS,
    canvas = Object.assign(document.createElement("canvas"), { width: cell, height: HIGH }),
    pen = canvas.getContext("2d", { willReadFrequently: true }),
    dots = new Uint8Array(WIDE * TALL),
    sheet = new THREE.DataTexture(dots, WIDE, TALL, THREE.RedFormat);
  if (!pen) throw new Error("no 2d canvas");
  Object.assign(sheet, {
    anisotropy: 8,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    needsUpdate: true,
  });
  Object.assign(pen, { textAlign: "left", textBaseline: "alphabetic" });
  page.value = sheet;
  return shelf(SLOTS, (word, slot) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, cell, HIGH);
    pen.fillStyle = "#fff";
    for (const { runs, middle, stretch } of layout(word, cell)) {
      const biggest = Math.max(...runs.map((r) => r.size)),
        gap = biggest * 0.24,
        wide = runs.map(({ text, size }) => {
          pen.font = font(size);
          return pen.measureText(text).width;
        }),
        all = wide.reduce((a, b) => a + b, gap * (runs.length - 1)),
        tight = Math.min(1, (cell - ROOM * 2) / (all * stretch));
      pen.save();
      pen.translate(cell / 2, middle + biggest * 0.36 * Math.max(tight, KEEP));
      pen.scale(tight * stretch, Math.max(tight, KEEP));
      let at = -all / 2;
      runs.forEach(({ text, size }, k) => {
        pen.font = font(size);
        pen.fillText(text, at, 0);
        at += wide[k] + gap;
      });
      pen.restore();
    }
    printed(dots, pen.getImageData(0, 0, cell, HIGH).data, slot);
    sheet.needsUpdate = true;
  });
};
export const withSlot = (tone: Float32Array, slot: number): Float32Array => {
  const out = tone.slice();
  out[0] = slot;
  return out;
};
