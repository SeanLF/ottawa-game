import * as THREE from 'three/webgpu';

export const SHEET = { width: 512, height: 192, line: 64, badge: 128 };
const STACKS = {
  serif: ['600', 'Georgia, "Times New Roman", serif'],
  slab: ['700', 'Rockwell, "Roboto Slab", "Courier New", serif'],
  script: ['700', '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive'],
  sans: ['600', 'Futura, Avenir, "Century Gothic", sans-serif'],
  hand: ['700', '"Marker Felt", "Segoe Print", "Comic Sans MS", cursive'],
  poster: ['700', '"Avenir Next Condensed", "Arial Narrow", Impact, sans-serif'],
};
const PLAIN = 'Futura, Avenir, "Century Gothic", sans-serif';
const ROOM = 500;

const LEVELS = [
  [0, 0, 512, 64, 0, 64],
  [0, 64, 256, 32, 0, 96],
  [0, 96, 128, 16, 0, 112],
  [256, 64, 128, 128, 384, 64],
  [384, 64, 64, 64, 384, 128],
  [384, 128, 32, 32, 384, 160],
];

function fitted(ink, text, x, y, size, room, weight, stack) {
  ink.font = `${weight} ${size}px ${stack}`;
  const wide = ink.measureText(text).width;
  const fit = Math.min(1, room / Math.max(wide, 1));
  ink.font = `${weight} ${Math.round(size * Math.max(fit, Math.min(1, fit * 1.22)))}px ${stack}`;
  ink.fillText(text, x, y, room);
  return Math.min(room, wide);
}

function broken(name) {
  const words = name.split(' ');
  if (words.length < 2) return [name];
  let best = [name];
  let least = name.length;
  for (let k = 1; k < words.length; k++) {
    const halves = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
    const longest = Math.max(...halves.map((half) => half.length));
    if (longest < least) [best, least] = [halves, longest];
  }
  return best;
}

export function makeSheets(slots) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [SHEET.width, SHEET.height];
  const ink = canvas.getContext('2d', { willReadFrequently: true });
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  const size = SHEET.width * SHEET.height;
  const data = new Uint8Array(size * slots);
  const sheets = new THREE.DataArrayTexture(data, SHEET.width, SHEET.height, slots);
  sheets.format = THREE.RedFormat;
  sheets.minFilter = sheets.magFilter = THREE.LinearFilter;
  sheets.needsUpdate = true;

  function paint(slot, { name, line }, letters, glowing) {
    const [weight, stack] = STACKS[letters];
    ink.clearRect(0, 0, SHEET.width, SHEET.height);
    ink.fillStyle = '#fff';
    ink.shadowColor = '#fff';
    ink.shadowBlur = glowing ? 12 : 0;
    const text = letters === 'poster' ? name.toLocaleUpperCase('fr-CA') : name;
    const wide = fitted(ink, text, 256, 25, 42, ROOM, weight, stack);
    ink.shadowBlur = 0;
    const under = fitted(ink, line, 256, 54, 16, ROOM, '500', PLAIN);
    const rows = broken(name);
    rows.forEach((row, k) => {
      fitted(ink, row, 320, 128 + (k - (rows.length - 1) / 2) * 34 - 8, 30, 108, weight, stack);
    });
    fitted(ink, line, 320, rows.length > 1 ? 174 : 158, 13, 96, '500', PLAIN);
    for (const [x, y, w, h, toX, toY] of LEVELS) ink.drawImage(canvas, x, y, w, h, toX, toY, w / 2, h / 2);
    const pixels = ink.getImageData(0, 0, SHEET.width, SHEET.height).data;
    const from = slot * size;
    for (let i = 0; i < size; i++) data[from + i] = pixels[i * 4 + 3];
    sheets.addLayerUpdate(slot);
    sheets.needsUpdate = true;
    return Math.min(1, (Math.max(wide, under) + 14) / SHEET.width);
  }

  return { sheets, paint };
}
