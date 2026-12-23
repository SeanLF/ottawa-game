import { describe, expect, it } from 'vitest';
import { decodeLots, keepLots, lotsNear } from '../site/js/core/lots.js';

const pack = (rows) => {
  const v = new DataView(new ArrayBuffer(rows.length * 14));
  for (const [i, [x, z]] of rows.entries()) {
    v.setUint16(i * 14, x * 2, true);
    v.setUint16(i * 14 + 2, z * 2, true);
    v.setUint8(i * 14 + 8, 3);
  }
  return v.buffer;
};
const rows = [
  [100, 100],
  [200, 100],
  [300, 100],
  [100, 1500],
  [2500, 100],
  [2600, 100],
];
const lots = {
  ...decodeLots(
    pack(rows),
    [0, 0],
    [
      [0, 0, 3],
      [1, 3, 1],
      [128, 4, 2],
    ],
  ),
  trade: Uint8Array.of(1, 2, 3, 4, 5, 6),
};

describe('leaving houses out', () => {
  const left = keepLots(lots, (i) => i !== 1 && i !== 3);

  it('keeps the other houses with all they have', () => {
    expect(left.n).toBe(4);
    expect([...left.x]).toEqual([100, 300, 2500, 2600]);
    expect([...left.trade]).toEqual([1, 3, 5, 6]);
    expect(left.trade).toBeInstanceOf(Uint8Array);
    expect(lots.n).toBe(6);
  });

  it('still finds them by place', () => {
    expect(lotsNear(left, 300, 100, 20)).toEqual([1]);
    expect(lotsNear(left, 2600, 100, 20)).toEqual([3]);
    expect(lotsNear(left, 200, 100, 20)).toEqual([]);
    expect(left.cells.map(([key]) => key)).toEqual([0, 128]);
  });
});
