export const posted = (limit: number | null): number => (limit === null ? 0 : Math.round((limit * 3.6) / 10) * 10);
export const over = (kmh: number, sign: number): boolean => sign > 0 && kmh > sign;
