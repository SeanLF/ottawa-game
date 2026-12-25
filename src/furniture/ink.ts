import * as THREE from "three";

const WIDE = 1024, TALL = 2048, ACROSS = 2, HIGH = 80, ROOM = 14;
export const SLOTS = ACROSS * Math.floor(TALL / HIGH), GRID = new THREE.Vector3(ACROSS, HIGH / TALL, 0), NONE = -1;
export const LETTERS = { from: 0.2, dark: [0.008, 0.03, 0.1], pale: [0.86, 0.84, 0.77] } as const;
export const shelf = (size: number, draw: (word: string, slot: number) => void) => {
  const at = new Map<string, number>(), used = new Map<string, number>();
  let round = 0;
  return {
    next: () => { round += 1; },
    slot: (word: string): number => {
      if (!word) return NONE;
      const had = at.get(word);
      used.set(word, round);
      if (had !== undefined) return had;
      const old = at.size < size ? null : [...at.keys()].filter((w) => used.get(w) !== round).sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))[0];
      if (old === undefined) return NONE;
      const slot = old === null ? at.size : at.get(old) ?? NONE;
      if (old !== null) { at.delete(old); used.delete(old); }
      at.set(word, slot);
      draw(word, slot);
      return slot;
    },
  };
};
export const page: { value: THREE.Texture | null } = { value: null };
export const ink = () => {
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDE, height: TALL }), pen = canvas.getContext("2d"), sheet = new THREE.CanvasTexture(canvas), cell = WIDE / ACROSS;
  if (!pen) throw new Error("no 2d canvas");
  Object.assign(sheet, { format: THREE.RedFormat, anisotropy: 8, flipY: false });
  Object.assign(pen, { textAlign: "center", textBaseline: "middle" });
  page.value = sheet;
  return shelf(SLOTS, (word, slot) => {
    const x = (slot % ACROSS) * cell, y = Math.floor(slot / ACROSS) * HIGH;
    pen.font = "600 56px system-ui, sans-serif";
    const tight = Math.min(1, (cell - ROOM * 2) / pen.measureText(word).width);
    pen.fillStyle = "#000";
    pen.fillRect(x, y, cell, HIGH);
    pen.fillStyle = "#fff";
    pen.save();
    pen.translate(x + cell / 2, y + HIGH / 2 + 3);
    pen.scale(tight, Math.max(tight, 0.7));
    pen.fillText(word, 0, 0);
    pen.restore();
    sheet.needsUpdate = true;
  });
};
