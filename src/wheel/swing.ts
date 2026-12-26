/** How far to turn from one angle to another, the short way round, in degrees. */
export const shortest = (from: number, to: number): number => ((to - from) % 360 + 540) % 360 - 180;
