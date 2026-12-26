/** The number on the sign for a limit in metres a second: tens, as they stand at the road. Nothing where there is no limit. */
export const posted = (limit: number | null): number => (limit === null ? 0 : Math.round((limit * 3.6) / 10) * 10);
/** What his dial shows is more than what the sign allows. */
export const over = (kmh: number, sign: number): boolean => sign > 0 && kmh > sign;
