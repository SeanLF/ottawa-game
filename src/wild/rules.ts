export const ridingAs = (ride: string | null, laced: boolean): string | null => ride ?? (laced ? "skates" : null);
export const isBin = (name: string): boolean => name === "bin" || name === "sorting";
export const openCountry = (built: boolean, coming: boolean, far: boolean): boolean => !built && !coming && far;
