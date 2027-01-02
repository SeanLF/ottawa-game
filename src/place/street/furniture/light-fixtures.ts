import type { Group } from "./instanced-items.ts";
import { type Fixture, fixtureLight, lampTone } from "./lamps.ts";
import { ALWAYS, POOL } from "./part-layout.ts";

export const fixtureGroup = (fixtures: readonly Fixture[]): Group => {
  const places = new Float32Array(fixtures.length * 16),
    tones = new Float32Array(fixtures.length * 4);
  fixtures.forEach((fixture, k) => {
    places.set([...fixture.at, 1], k * 16 + 12);
    tones.set(lampTone(fixtureLight(fixture)), k * 4);
  });
  return {
    shape: POOL,
    reach: 420,
    near: 0,
    places,
    tones,
    count: fixtures.length,
    city: 0,
    months: ALWAYS,
    ...(fixtures.every(({ aim }) => aim === "down") && { lightDown: true }),
  };
};
