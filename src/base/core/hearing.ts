export interface Listener {
  x: number;
  y: number;
  look: number;
}
export interface Heard {
  left: number;
  far: number;
}
export const heard = (point: { x: number; y: number }, listener: Listener): Heard => ({
  left: Math.sin(Math.atan2(point.y - listener.y, point.x - listener.x) - listener.look),
  far: Math.hypot(point.x - listener.x, point.y - listener.y),
});
