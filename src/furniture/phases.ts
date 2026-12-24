import rules from "../traffic.json" with { type: "json" };

export type Lamp = "red" | "amber" | "green";
export type Sign = "walk" | "hurry" | "wait";
const { main, cross, clear, amber, flash } = rules.lights, APART = 17.3;
export const round = main + cross + clear * 2;
export const beat = { value: 0 };
export const shift = (crossing: number): number => (crossing * APART) % round;
export const side = (axis: number, dx: number, dy: number): 0 | 1 => (Math.abs(dx * Math.cos(axis) + dy * Math.sin(axis)) > 0.7 ? 0 : 1);
const into = (crossing: number, way: 0 | 1, t: number): number => (((t + shift(crossing) - way * (main + clear)) % round) + round) % round;
const open = (way: 0 | 1): number => (way ? cross : main);
export const lamp = (crossing: number, way: 0 | 1, t: number): Lamp => { const on = into(crossing, way, t); return on < open(way) ? "green" : on < open(way) + amber ? "amber" : "red"; };
export const sign = (crossing: number, way: 0 | 1, t: number): Sign => { const on = into(crossing, way, t); return on < open(way) - flash ? "walk" : on < open(way) ? "hurry" : "wait"; };
export const PHASES = `
float intoPhase(vec2 who) { return mod(uBeat + who.x - who.y * ${(main + clear).toFixed(1)}, ${round.toFixed(1)}); }
float openPhase(vec2 who) { return who.y > 0.5 ? ${cross.toFixed(1)} : ${main.toFixed(1)}; }
float lampAt(vec2 who) { float on = intoPhase(who), end = openPhase(who); return on < end ? 2.0 : on < end + ${amber.toFixed(1)} ? 1.0 : 0.0; }
float signAt(vec2 who) { float on = intoPhase(who), end = openPhase(who); return on < end - ${flash.toFixed(1)} ? 2.0 : on < end ? 1.0 : 0.0; }
float leftAt(vec2 who) { return ceil(openPhase(who) - intoPhase(who)); }`;
