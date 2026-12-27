export type At = readonly [lng: number, lat: number];
const RAD = Math.PI / 180;
/** The way from one place to another, in degrees from north, clockwise. */
export const bearing = ([ax, ay]: At, [bx, by]: At): number =>
  (Math.round(Math.atan2((bx - ax) * Math.cos(ay * RAD), by - ay) / RAD) + 360) % 360;
