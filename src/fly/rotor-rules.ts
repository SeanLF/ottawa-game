import { z } from "zod";
import raw from "./rotor.json" with { type: "json" };
const positive = z.number().positive();
export const rotor = z.object({ flight: z.object({ speed: positive, gain: positive, drag: positive, climb: positive, sink: positive, vertical: positive, bank: positive, hard: positive }), hunt: z.object({ leaves: positive, after: positive, height: positive, radius: positive, turn: positive, range: positive, memorial: positive, retreat: positive }), kinds: z.array(z.object({ id: z.string(), says: z.string(), paint: z.string(), mass: positive, driver: z.string(), at: z.tuple([z.number(), z.number()]), source: z.string() })) }).parse(raw);
export const available = (style: string, child: boolean, police = false): boolean => !child && (style === "today" || style === "cyberpunk" && police);
export interface RotorMotion { vx: number; vy: number; up: number; z: number; pitch: number; broken: boolean }
/** Exponential response keeps momentum independent of frame rate; collective returns to hover. */
export const rotored = (m: RotorMotion, stick: { ahead: number; side: number; up: number; face: number }, floor: number, dt: number): RotorMotion => {
  const f = rotor.flight, k = 1 - Math.exp(-(stick.ahead || stick.side ? f.gain : f.drag) * dt), c = Math.cos(stick.face), s = Math.sin(stick.face), speed = f.speed / Math.max(1, Math.hypot(stick.ahead, stick.side));
  const vx = m.vx + ((c * stick.ahead + s * stick.side) * speed - m.vx) * k, vy = m.vy + ((s * stick.ahead - c * stick.side) * speed - m.vy) * k, up = m.up + ((m.broken ? -f.sink : stick.up * (stick.up > 0 ? f.climb : f.sink)) - m.up) * (1 - Math.exp(-f.vertical * dt)), z = Math.max(floor, m.z + up * dt);
  return { vx, vy, up: z <= floor ? 0 : up, z, pitch: -(vx * c + vy * s) / f.speed * f.bank, broken: m.broken || z <= floor && up < -f.hard };
};
export interface Watch { since: number | null; phase: "wait" | "circle" | "retreat" | "landed"; hurt: number | null }
export const watch = (state: Watch, now: number, target: { leaves: number; out: boolean; hidden: boolean; allowed: boolean; hit: boolean; far: number }) => {
  const h = rotor.hunt, eligible = target.allowed && target.out && target.leaves >= h.leaves && target.far >= h.memorial;
  const since = eligible ? state.since ?? now : null, hurt = target.hit ? state.hurt ?? now : state.hurt;
  const phase = hurt !== null ? now - hurt >= h.retreat ? "landed" : "retreat" : since !== null && now - since >= h.after ? "circle" : "wait";
  return { since, hurt, phase, sees: eligible && phase === "circle" && !target.hidden } as const;
};
