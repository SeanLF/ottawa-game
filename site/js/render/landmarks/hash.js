/**
 * @param {string} text
 * @param {number} salt
 */
export const hashOf = (text, salt) => {
  let h = Math.round(salt * 10) | 0;
  for (const c of text) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  return ((h >>> 0) % 10007) / 10007;
};
