import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = (file: string): string => readFileSync(join(import.meta.dirname, "..", file), "utf8");
const between = (text: string, from: string, to: string): string => {
  const at = text.indexOf(from);
  assert.ok(at >= 0, from);
  return text.slice(at, text.indexOf(to, at));
};
const GROUPS: Record<string, () => string> = {
  "crowd.steps": () => between(source("life/people/system.ts"), "steps: (", "\n"),
  "wheels.steps": () => between(source("life/traffic/system.ts"), "steps: (", "\n"),
  "buses.steps": () => between(source("life/public-transport/system.ts"), "steps: (", "\n"),
  falls: () => between(source("life/physics/city-physics-bridge.ts"), "export const falls", "\n];"),
  "sounds.talking": () => between(source("base/sound/ambient-sounds.ts"), "talking: [", "his: ["),
  "sounds.his": () => between(source("base/sound/ambient-sounds.ts"), "    his: [", "\n  };"),
};
export const listed = (text = between(source("/main.ts"), "const lively", "\n];")): string[] =>
  [...text.matchAll(/(peopleStep|outdoorStep)\(\s*"([^"]+)"|\.\.\.([\w.]+)/g)].flatMap(([, kind, name, group]) => {
    if (group) {
      assert.ok(GROUPS[group], group);
      return listed(GROUPS[group]());
    }
    return [kind === "outdoorStep" ? `${name} outdoors` : name];
  });
const PARTS: Record<string, () => string> = {
  airSteps: () => source("place/nature/sky/weather.ts"),
  "drifting(": () => between(source("play/rides/drifting.ts"), "export const drifting", "\n  });"),
  "sight.step": () => source("place/nature/sky/shadow-casting.ts"),
  scenery: () => source("place/ground/city-blocks/scenery.ts"),
  lively: () => "",
};
const STEP =
  /stepIn\(\s*"(\w+)",\s*"([^"]+)"|name: "([^"]+)",\s*phase: "(\w+)"|\.\.\.(airSteps|scenery|lively)\b|\b(drifting\(|sight\.step)/g;
export const framed = (
  text = between(source("/main.ts"), "{ run, times } = stepping(", "{ safe, now"),
): [phase: string, name: string][] =>
  [...text.matchAll(STEP)].flatMap(([, phase, name, own, at, spread, part]) => {
    const inside = PARTS[spread ?? part];
    if (inside) return framed(inside());
    return [[phase ?? at, name ?? own] as [string, string]];
  });
