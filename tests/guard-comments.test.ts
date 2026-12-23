import { describe, expect, it } from 'vitest';
import { allowedScript, compare } from '../tools/guard-comments.ts';

describe('comment rule', () => {
  it('allows tool directives and JSDoc that only states types', () => {
    expect(allowedScript('Line', ' biome-ignore lint/x/y: reason')).toBe(true);
    expect(allowedScript('Block', '* @type {number} ')).toBe(true);
    expect(allowedScript('Block', '*\n * @param {number} x\n * @returns {string}\n ')).toBe(true);
    expect(allowedScript('Block', '* @typedef {{ a: number }} Lot ')).toBe(true);
  });

  it('refuses prose, even inside JSDoc', () => {
    expect(allowedScript('Line', ' the lots')).toBe(false);
    expect(allowedScript('Block', '* The lots. ')).toBe(false);
    expect(allowedScript('Block', '* @param {number} x the lot ')).toBe(false);
    expect(allowedScript('Block', '* @returns {number} the sum ')).toBe(false);
  });

  it('lets the baseline cover each old comment once and reports the ones gone', () => {
    const { added, gone } = compare([{ text: 'a' }, { text: 'a' }], ['a', 'b']);
    expect(added).toEqual([{ text: 'a' }]);
    expect(gone).toEqual(['b']);
  });
});
