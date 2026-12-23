import { abs, float, floor, fract, max, min, mix, smoothstep, step, texture, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { rgb } from '../tsl.js';
import { cover, inBox, not, pickOf, rnd } from './frame.js';

const NAMES = [
  ['Boulangerie du Coin', 'Corner Bakery'],
  ['Épicerie Rideau', 'Grocery'],
  ['Shawarma du Marché', 'Market Shawarma'],
  ['Librairie Usagée', 'Used Books'],
  ['Vélos et Pièces', 'Bicycle Repair'],
  ['Cordonnerie', 'Shoe Repair'],
  ['Phở Somerset', 'Soupes et Nouilles'],
  ['Quincaillerie', 'Hardware'],
  ['Fromagerie', 'Cheese and Milk'],
  ['Café du Canal', 'Coffee, Skates Sharpened'],
  ['Tricots et Laine', 'Yarn and Mitts'],
  ['Barbier', 'Barber'],
  ['Disques Outaouais', 'Records'],
  ['Pharmacie', 'Drugs and Sundries'],
  ['Fleurs', 'Cut Flowers'],
  ['Poissonnerie', 'Fish and Ice'],
  ['Atelier de Bois', 'Wood Shop'],
  ['Dépanneur', 'Open Late'],
  ['Crêpes et Galettes', 'Pancakes All Day'],
  ['Buanderie', 'Laundry and Tea'],
  ['Papeterie', 'Paper and Ink'],
  ['Couture', 'Mending and Tailor'],
  ['Friperie', 'Second Hand'],
  ['Boucherie', 'Butcher'],
];
const WALL_SIGNS = [
  ['FARINE', 'Moulins de la Chaudière  ·  Flour'],
  ['BOIS & CHARBON', 'Wood and coal, delivered daily'],
  ['BISCUITS', 'Fresh from the oven on Bank Street'],
  ['PATINS', 'Skates made and mended'],
  ['LAINE', 'Mitts, tuques, blankets'],
  ['ALLUMETTES', 'Hull matches strike anywhere'],
  ['GLACE', 'River ice, cut in January'],
  ['CANOTS', 'Canoes built and patched'],
];
const ROWS = 32;
const SIZE = [1024, 64];

let atlas = null;
function letters() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE[0];
  canvas.height = SIZE[1] * ROWS;
  const ink = canvas.getContext('2d');
  ink.fillStyle = '#fff';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  const faces = [
    'Georgia, serif',
    'Futura, Avenir, sans-serif',
    'Copperplate, Georgia, serif',
    'Rockwell, Georgia, serif',
  ];
  NAMES.forEach(([french, english], i) => {
    const y = i * SIZE[1];
    ink.font = `700 40px ${faces[i % faces.length]}`;
    ink.fillText(french, 512, y + 24, 900);
    ink.font = `400 17px ${faces[(i + 1) % faces.length]}`;
    ink.fillText(english, 512, y + 53, 900);
  });
  WALL_SIGNS.forEach(([word, line], i) => {
    const y = (NAMES.length + i) * SIZE[1];
    ink.font = '700 46px Rockwell, Georgia, serif';
    ink.fillText(word, 512, y + 24, 960);
    ink.font = '400 17px Futura, Avenir, sans-serif';
    ink.fillText(line, 512, y + 54, 960);
  });
  atlas = new THREE.CanvasTexture(canvas);
  atlas.anisotropy = 8;
  return atlas;
}

function lettering(row, u, v, fw) {
  const level = max(fw.x.mul(SIZE[0]), fw.y.mul(SIZE[1])).max(1).log2();
  const at = vec2(u.clamp(0, 1), not(row.add(v.oneMinus().clamp(0.02, 0.98)).div(ROWS)));
  return texture(letters(), at)
    .level(level.min(4))
    .a.mul(cover(u, 0, 1, fw.x))
    .mul(cover(v, 0, 1, fw.y))
    .mul(not(smoothstep(3, 5, level)));
}

export function shopSign(x, y, wide, high, pick, fw) {
  const long = min(wide.mul(1.7), high.mul(17));
  const tall = long.div(16);
  return lettering(
    floor(pick.mul(NAMES.length)),
    x.div(long).add(0.5),
    y.sub(high.mul(0.5)).div(tall).add(0.5),
    fw.div(vec2(long, tall)),
  );
}

export function ghostSign(at, high, noise) {
  const pick = rnd(at.seed, 61.3);
  const wide = min(at.w.sub(1.6), 11).max(0.5);
  const tall = wide.mul(0.19);
  const x = at.u.sub(at.w.mul(0.5)).toVar();
  const y = at.y.sub(high.sub(tall).sub(1.4)).toVar();
  const board = inBox(x, y, wide.mul(-0.5), wide.mul(0.5), float(0), tall, at.fw);
  const inner = inBox(x, y, wide.mul(-0.5).add(0.14), wide.mul(0.5).sub(0.14), float(0.14), tall.sub(0.14), at.fw);
  const word = lettering(
    floor(pick.mul(WALL_SIGNS.length)).add(NAMES.length),
    x.div(wide).mul(0.44).add(0.5),
    y.div(tall).sub(0.5).mul(1.25).add(0.5),
    at.fw.div(vec2(wide.div(0.44), tall)),
  );
  const ground = pickOf(fract(pick.mul(5.7)), ['#c9bfa4', '#6e3328', '#2c3d4c', '#39513f'].map(rgb));
  const ink = pickOf(fract(pick.mul(5.7)), ['#5c241c', '#d8ccae', '#d2b77a', '#dccfae'].map(rgb));
  const flake = smoothstep(0.35, 0.72, noise.x.mul(0.5).add(noise.y.mul(0.5)));
  return {
    colour: mix(ground, ink, max(word, not(inner))),
    amount: board.mul(not(flake.mul(0.7))).mul(0.8),
  };
}

export function mural(at, high) {
  const pick = rnd(at.seed, 17.9);
  const top = high.sub(1);
  const low = max(top.sub(at.w.mul(0.72)), 1.2).toVar();
  const tall = top.sub(low).max(1).toVar();
  const v = at.y.sub(low).div(tall).toVar();
  const u = at.u.div(at.w).toVar();
  const night = step(0.5, pick);
  const sky = mix(
    mix(rgb('#d98a4a'), rgb('#7fa3a8'), smoothstep(0.35, 0.95, v)),
    mix(rgb('#8a5a6a'), rgb('#25344f'), smoothstep(0.35, 0.9, v)),
    night,
  ).toVar();
  const disc = vec2(u.sub(pick.mul(0.5).add(0.25)).mul(at.w), v.sub(0.7).mul(tall)).length();
  sky.assign(
    mix(
      sky,
      mix(rgb('#e8c060'), rgb('#e6dfca'), night),
      not(smoothstep(at.w.mul(0.12), at.w.mul(0.12).add(0.03), disc)),
    ),
  );
  const hills = ['#5d7a80', '#4c6b58', '#a3532f', '#c98a3a', '#2f4f3f'].map(rgb);
  hills.forEach((hill, i) => {
    const wave = u.mul(3.1 + i * 1.3).add(pick.mul(40 + i * 7));
    const ridge = wave
      .sin()
      .mul(0.5)
      .add(wave.mul(2.3).sin().mul(0.25))
      .mul(0.075)
      .add(0.56 - i * 0.095);
    sky.assign(mix(sky, hill, cover(v, -1, ridge, at.fw.y.div(tall))));
  });
  const water = cover(v, -1, 0.11, at.fw.y.div(tall));
  const ripple = step(0.6, fract(v.mul(70).add(u.mul(5).sin()))).mul(0.12);
  sky.assign(mix(sky, rgb('#2f6274').add(ripple), water));
  const inside = inBox(at.u, at.y, float(0.3), at.w.sub(0.3), low, top, at.fw);
  return { colour: sky, amount: inside.mul(0.86) };
}

export function posters(at, s) {
  const x = at.u.div(0.62);
  const cell = floor(x);
  const a = rnd(cell.add(at.seed), 5.1);
  const b = rnd(cell.add(at.seed), 9.7);
  const shown = step(0.45, a)
    .mul(step(cell.mul(0.62).add(0.62), at.w))
    .mul(step(0, cell));
  const lift = b.mul(0.35).add(0.95);
  const sheet = inBox(fract(x).mul(0.62), at.y, float(0.05), float(0.53), lift, lift.add(0.68), at.fw).mul(shown);
  const paper = pickOf(b, ['#cfc6b0', '#b8452f', '#d2a03c', '#3f6f7a', '#d8d2c2', '#6b8a4a'].map(rgb));
  const block = inBox(
    fract(x).mul(0.62),
    at.y,
    float(0.1),
    float(0.48),
    lift.add(a.mul(0.2).add(0.1)),
    lift.add(0.58),
    at.fw,
  );
  const lines = step(0.5, fract(at.y.mul(24))).mul(cover(at.y, lift.add(0.05), lift.add(0.16), at.fw.y));
  const print = mix(
    paper,
    pickOf(fract(a.mul(7.3)), ['#2a2a2c', '#7a2a24', '#25405c'].map(rgb)),
    max(block.mul(0.75), lines.mul(0.4)),
  );
  s.colour.assign(mix(s.colour, print.mul(0.8), sheet.mul(0.92)));
}

export function scribble(at, s, noise, low, high, amount) {
  const line = not(smoothstep(0.012, 0.03, abs(noise.z.mul(0.7).add(noise.w.mul(0.3)).sub(0.5))));
  const where = smoothstep(0.5, 0.6, noise.x).mul(cover(at.y, low, high, 0.3));
  const ink = pickOf(rnd(at.seed, 77), ['#1f2226', '#a33a30', '#2f5f8a', '#d8d2c4'].map(rgb));
  s.colour.assign(
    mix(
      s.colour,
      ink,
      line
        .mul(where)
        .mul(amount)
        .mul(not(smoothstep(0.02, 0.08, at.px))),
    ),
  );
}
