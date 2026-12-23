import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bands, decodeStreets, streetsNear } from '../site/js/core/streets.js';

const kinds = JSON.parse(readFileSync(new URL('../site/plan/streets.json', import.meta.url), 'utf8'));
const has = (kind, surface) => kind.strips.some(([s]) => s === surface);

describe('street kinds', () => {
  it.each(kinds)('$id fills its width from front to front at its narrowest and widest', (kind) => {
    for (const width of kind.width) {
      const all = bands(kind, width);
      expect(all[0].from).toBeCloseTo(-width / 2);
      expect(all.at(-1).to).toBeCloseTo(width / 2);
      for (const [i, band] of all.entries()) {
        expect(band.to).toBeGreaterThan(band.from);
        if (i) expect(band.from).toBeCloseTo(all[i - 1].to);
      }
    }
  });

  it('never puts a cycle track beside a tram without a hedge of 2.5 m', () => {
    for (const { id, strips } of kinds)
      for (const [i, [surface]] of strips.entries()) {
        if (!surface.startsWith('tram')) continue;
        for (const [next, width] of [strips[i - 1], strips[i + 1]].filter(Boolean)) {
          expect(next, id).not.toBe('cycle');
          if (has({ strips }, 'cycle')) expect([next, width >= 2.5], id).toEqual(['hedge', true]);
        }
      }
  });

  it('keeps trams at 20 km/h where nothing stands between them and people', () => {
    for (const kind of kinds)
      if (has(kind, 'tram') || (has(kind, 'tramgrass') && !has(kind, 'hedge')))
        expect(kind.kmh).toBeLessThanOrEqual(20);
  });
});

describe('packed streets', () => {
  const view = new DataView(new ArrayBuffer(28));
  const record = (at, ends, bytes, name) => {
    for (const [i, v] of ends.entries()) view.setUint16(at + i * 2, v, true);
    for (const [i, v] of bytes.entries()) view.setUint8(at + 8 + i, v);
    view.setUint16(at + 12, name, true);
  };
  record(0, [2000, 2000, 2200, 2000], [4, 92, 24, 0], 7);
  record(14, [6000, 6000, 6000, 6100], [0, 24, 0, 0], 0);
  const streets = decodeStreets(
    view.buffer,
    [-1000, -1000],
    [
      [65, 0, 1],
      [130, 1, 1],
    ],
  );

  it('decodes metres, widths and the ends to shorten', () => {
    expect([streets.x0[0], streets.z0[0], streets.x1[0], streets.z1[0]]).toEqual([0, 0, 100, 0]);
    expect([streets.kind[0], streets.width[0], streets.cut0[0], streets.name[0]]).toEqual([4, 23, 6, 7]);
  });

  it('finds a street by its middle, not only by its ends', () => {
    expect(streetsNear(streets, 50, 8, 10)).toEqual([0]);
    expect(streetsNear(streets, 50, 30, 10)).toEqual([]);
  });
});
