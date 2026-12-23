import { placesOf, ridersOf } from '../core/riders.js';
import { placeIn } from '../core/tramway.js';

const SIGHT = 55;
const TRAMS = 3;
const FORGET = 12;
const HEAD = { sit: 0.72, hold: 1.62, park: 1.2, drive: 0.72 };
const CLIPS = { sit: 'sit', hold: 'hold', park: 'idle', drive: 'sit' };
const WHO = { sit: 'rider', hold: 'adult', park: 'chair', drive: 'adult' };
const { hypot, min, max } = Math;

export function makePassengers(folk, spec) {
  const places = placesOf(spec);
  const lists = new Map();
  const aboard = new Map();

  function ridersIn(tram) {
    if (!lists.has(tram)) lists.set(tram, ridersOf(places, tram.seed));
    return lists.get(tram);
  }
  function rigsIn(tram) {
    if (!aboard.has(tram))
      aboard.set(
        tram,
        ridersIn(tram).map((rider) => ({ rider, rig: folk.person(rider.seed, WHO[rider.how]) })),
      );
    return aboard.get(tram);
  }

  return {
    places,
    ridersIn,
    draw(dt, trams, eye) {
      const near = trams.filter(({ far }) => far < SIGHT).slice(0, TRAMS);
      if (aboard.size > FORGET) for (const tram of aboard.keys()) if (!near.includes(tram)) aboard.delete(tram);
      for (const tram of near)
        for (const { rider, rig } of rigsIn(tram)) {
          const { i, at, how } = rider;
          if (how === 'drive' && (spec.sections[i].turn ? -1 : 1) !== tram.dir) continue;
          const { x, y, z, yaw } = placeIn(tram.frames[i], at);
          rig.stand(x, y, z, yaw).play(dt, CLIPS[how]);
          rig.indoors = true;
          const gap = hypot(x - eye.x, y + HEAD[how] - eye.y, z - eye.z);
          folk.show(rig, min(1, max(0, (gap - 0.6) / 0.35)));
        }
    },
  };
}
