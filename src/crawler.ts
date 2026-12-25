/** How far the running gear of a snow machine has come: metres of belt on the left and on the right, the brush in radians, the blade from 0 (on the ground) to 1 (up). */
export interface Gear { left: number; right: number; brush: number; lift: number }
export const still = (): Gear => ({ left: 0, right: 0, brush: 0, lift: 1 });
export const SPIN = 5, LIFTS = 0.9;
/** One step of a machine that goes `ahead` metres and turns by `turn` (to the left is positive). Each side runs as far as the ground passes under it, so in a curve the outer side runs further. The brush and the blade follow the work. */
export const geared = (g: Gear, { ahead, turn, gauge, works, dt }: { ahead: number; turn: number; gauge: number; works: boolean; dt: number }): Gear => ({
  left: g.left + ahead - (turn * gauge) / 2, right: g.right + ahead + (turn * gauge) / 2, brush: (g.brush + (works ? SPIN * dt : 0)) % (Math.PI * 2),
  lift: Math.max(0, Math.min(1, g.lift + ((works ? -1 : 1) * dt) / LIFTS)),
});
/** Brake lamp and blade in one number, as the shader of src/wheels.ts reads them. */
export const lever = (brakes: boolean, lift: number): number => (brakes ? 1 : 0) + Math.round(lift * 100) * 10;
/** The trembling of an engine: three small angles, more under load than at rest. */
export const tremble = (t: number, load: number): [number, number, number] => { const k = 0.0016 + 0.0022 * load; return [Math.sin(t * 61) * k, Math.sin(t * 47 + 1) * k * 0.6, Math.sin(t * 73 + 2) * k * 1.3]; };
