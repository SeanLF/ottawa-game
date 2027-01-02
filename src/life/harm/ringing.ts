export const LASTS = 22,
  APART = 0.95;
export const rings = (since: number | undefined, t: number): boolean =>
  since !== undefined && t >= since && t - since < LASTS;
export const tells = (since: number, was: number, t: number): boolean =>
  rings(since, t) && (was < since || Math.floor((t - since) / APART) > Math.floor((was - since) / APART));
