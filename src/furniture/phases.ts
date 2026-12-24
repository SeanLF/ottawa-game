import rules from "../traffic.json" with { type: "json" };

export type Lamp = "red" | "amber" | "green";
export type Sign = "walk" | "hurry" | "wait";
const APART = 17.3, now = rules.lights;
const amber = (): number => Math.min(now.amber, now.clear);
const open = (way: 0 | 1): number => (way ? now.cross : now.main);
export const round = (): number => now.main + now.cross + now.clear * 2;
export const beat = { value: 0 };
export const turns = { get value(): number[] { return [now.main, now.cross, now.clear, amber()]; } };
export const hurry = { get value(): number { return now.flash; } };
export const shift = (crossing: number): number => crossing * APART;
export const side = (axis: number, dx: number, dy: number): 0 | 1 => (Math.abs(dx * Math.cos(axis) + dy * Math.sin(axis)) > 0.7 ? 0 : 1);
const into = (crossing: number, way: 0 | 1, t: number): number => { const all = round(); return (((t + shift(crossing) - way * (now.main + now.clear)) % all) + all) % all; };
export const lamp = (crossing: number, way: 0 | 1, t: number): Lamp => { const on = into(crossing, way, t); return on < open(way) ? "green" : on < open(way) + amber() ? "amber" : "red"; };
export const sign = (crossing: number, way: 0 | 1, t: number): Sign => { const on = into(crossing, way, t); return on < open(way) - now.flash ? "walk" : on < open(way) ? "hurry" : "wait"; };
export const PHASES = `
uniform vec4 uTurns; uniform float uHurry;
float intoPhase(vec2 who) { return mod(uBeat + who.x - who.y * (uTurns.x + uTurns.z), uTurns.x + uTurns.y + uTurns.z * 2.0); }
float openPhase(vec2 who) { return who.y > 0.5 ? uTurns.y : uTurns.x; }
float lampAt(vec2 who) { float on = intoPhase(who), end = openPhase(who); return on < end ? 2.0 : on < end + uTurns.w ? 1.0 : 0.0; }
float signAt(vec2 who) { float on = intoPhase(who), end = openPhase(who); return on < end - uHurry ? 2.0 : on < end ? 1.0 : 0.0; }
float leftAt(vec2 who) { return ceil(openPhase(who) - intoPhase(who)); }`;
export const clocks = { uBeat: beat, uTurns: turns, uHurry: hurry };
