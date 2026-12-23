import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { Actor } from '../site/js/core/actor.js';
import { openClothes, openPeople, poseTable, ROW } from '../site/js/core/people.js';
import { dress, outline, packed, SEASONS, SLOTS, unpacked, worn } from '../site/js/core/wardrobe.js';

const bytes = (name) => {
  const file = readFileSync(new URL(`../site/models/${name}`, import.meta.url));
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
};
const pack = openPeople(bytes('people.bin'));
const { data, cast } = poseTable(pack);
const { bones } = pack.head;

function joint(person, row, name) {
  const i = bones.indexOf(name);
  const [x, y, z] = new Float32Array(pack.bytes, pack.start + person.about.joints[0] + i * 12, 3);
  const o = (row * ROW + i * 2) * 4;
  const [a, b, c, w] = data.subarray(o, o + 4);
  const [u, v, t] = [2 * (b * z - c * y), 2 * (c * x - a * z), 2 * (a * y - b * x)];
  return [x + w * u + b * t - c * v, y + w * v + c * u - a * t, z + w * t + a * v - b * u].map(
    (n, k) => n + data[o + 4 + k],
  );
}

function treadSpeed(person, clip) {
  const steps = [];
  for (const toe of ['L Toe0', 'R Toe0']) {
    const path = Array.from({ length: clip.rows + 1 }, (_, r) => joint(person, clip.row + r, toe));
    const ground = Math.min(...path.map((p) => p[1])) + 0.012;
    for (let r = 0; r < clip.rows; r++)
      if (path[r][1] < ground && path[r + 1][1] < ground) steps.push((path[r][2] - path[r + 1][2]) * clip.rows);
  }
  return steps.sort((a, b) => a - b)[steps.length >> 1];
}

test('the foot on the ground moves back as fast as the person moves on, within 5%', () => {
  for (const person of cast)
    for (const name of ['walk', 'stroll']) {
      const clip = person.clips[name];
      if (!clip || person.about.with === 'chair') continue;
      expect(Math.abs(treadSpeed(person, clip) / clip.stride - 1)).toBeLessThan(0.05);
    }
});

test('a wheelchair rolls as far as its wheels turn', () => {
  for (const person of cast.filter((p) => p.about.with === 'chair')) {
    const { row, rows, stride } = person.clips.walk;
    const wheel = (r) => data.subarray(((row + r) * ROW + bones.indexOf('Wheel L') * 2) * 4);
    let turned = 0;
    for (let r = 0; r < rows; r++) {
      const [a, b] = [wheel(r), wheel(r + 1)];
      turned += 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[3] * b[3])));
    }
    expect(Math.abs((turned * 0.305) / stride - 1)).toBeLessThan(0.05);
  }
});

test('nobody stands beside a twin, or beside a top or a coat of the same colour in any season', () => {
  const beside = [];
  for (let seed = 0; seed < 8; seed++) {
    const look = dress(cast, seed * 31.7, { beside });
    const alike = (b) => SEASONS.some((season) => outline(b, season).body === outline(look, season).body);
    expect(beside.some((b) => b.who === look.who || alike(b))).toBe(false);
    beside.push(look);
  }
});

test('the wardrobe and clothes.bin name the same garments in the same order', () => {
  const { slots } = openClothes(bytes('clothes.bin')).head;
  const cut = Object.entries(slots).map(([slot, garments]) => [slot, garments.map(({ name }) => name)]);
  expect(cut).toEqual(Object.entries(SLOTS).map(([slot, { garments }]) => [slot, garments]));
});

test('in winter everybody wears a coat, something on the feet and covered legs, and skates only on the ice', () => {
  for (let seed = 0; seed < 2000; seed++) {
    const [street, ice] = [false, true].map((there) => dress(cast, seed * 3.3, { ice: there }));
    const { wears } = street.winter;
    expect(worn(wears, 'outer')).toBeDefined();
    expect(['boots', 'low']).toContain(worn(wears, 'feet'));
    if (cast[street.who].about.bare) expect(worn(wears, 'legs')).toBeDefined();
    expect(worn(ice.winter.wears, 'feet')).toBe('skates');
    for (const { wears: all, cut } of SEASONS.map((season) => street[season]))
      expect([Math.fround(all), Math.fround(cut)]).toEqual([all, cut]);
  }
});

test('some people in the crowd use a wheelchair or a cane, and nobody on a bike does', () => {
  const looks = (who) => Array.from({ length: 4000 }, (_, i) => cast[dress(cast, i * 3.3, { who }).who].about);
  expect(looks('anyone').some((p) => p.with === 'chair')).toBe(true);
  expect(looks('anyone').some((p) => p.with === 'cane')).toBe(true);
  expect(looks('rider').every((p) => p.with === null)).toBe(true);
});

test('walking the same metres in one step or in many ends on the same pose', () => {
  const [once, often] = [0, 1].map(() => new Actor(cast, dress(cast, 5, { who: 'adult' })));
  once.walk(0.5, 0.7);
  for (let k = 0; k < 10; k++) often.walk(0.05, 0.07);
  expect(often.phase).toBeCloseTo(once.phase, 6);
});

test('clothes, a phone, a turned head and a seat in the tram all fit in one number', () => {
  for (let style = 0; style < 16; style++)
    for (const prop of [false, true])
      for (const indoors of [false, true])
        for (const gaze of [-9, -1.4, -0.6, 0, 0.6, 1.4, 9]) {
          const n = packed(style, { prop, indoors, gaze });
          expect(Math.fround(n)).toBe(n);
          const back = unpacked(n);
          expect(back).toMatchObject({ worn: style, prop, indoors });
          expect(Math.abs(back.gaze - Math.max(-1.4, Math.min(1.4, gaze)))).toBeLessThan(0.03);
        }
});
