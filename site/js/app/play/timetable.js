import { END, SPEED } from '../../core/tramway.js';

const EASE = 1.1;
const DWELL = 15;
const APART = 420;
const SLIDE = 1.3;
const [OPENS, SHUTS] = [0.5, 1];

function trip(metres) {
  const top = Math.min(SPEED, Math.sqrt(metres * EASE));
  const ramp = top / EASE;
  const start = (top * ramp) / 2;
  const seconds = ramp * 2 + (metres - start * 2) / top;
  return {
    seconds,
    at(t) {
      const left = seconds - t;
      if (t < ramp) return { gone: (EASE * t * t) / 2, v: EASE * t };
      if (left < ramp) return { gone: metres - (EASE * left * left) / 2, v: EASE * left };
      return { gone: start + (t - ramp) * top, v: top };
    },
  };
}

const ease = (t) => t * t * (3 - 2 * t);
const doorsAt = (since, left) => ease(Math.max(0, Math.min(1, (since - OPENS) / SLIDE, (left - SHUTS) / SLIDE)));

export function makeTimetable(length) {
  const lap = length * 2;
  const n = Math.max(1, Math.round((length - END * 2) / APART));
  const along = Array.from({ length: n + 1 }, (_, i) => END + (i * (length - END * 2)) / n);
  const places = [
    ...along.slice(0, -1).map((d) => ({ d, dir: 1, u: d })),
    ...along
      .slice(1)
      .reverse()
      .map((d) => ({ d, dir: -1, u: lap - d })),
  ];
  let clock = 0;
  const stops = places.map((place, i) => {
    const metres = (places[(i + 1) % places.length].u - place.u + lap) % lap;
    const run = trip(metres);
    const stop = { ...place, arrive: clock, leave: clock + DWELL, metres, run };
    clock += DWELL + run.seconds;
    return stop;
  });

  return {
    lap,
    cycle: clock,
    stops,
    at(time) {
      const t = ((time % clock) + clock) % clock;
      const after = stops.findIndex((s) => s.arrive > t);
      const i = (after < 0 ? stops.length : after) - 1;
      const stop = stops[i];
      if (t <= stop.leave)
        return { u: stop.u, v: 0, stop: i, next: i, metres: 0, doors: doorsAt(t - stop.arrive, stop.leave - t) };
      const { gone, v } = stop.run.at(t - stop.leave);
      const next = (i + 1) % stops.length;
      return { u: (stop.u + gone) % lap, v, stop: null, next, metres: stop.metres - gone, doors: 0 };
    },
  };
}

export function wait({ cycle, stops }, i, time) {
  const since = (((time - stops[i].arrive) % cycle) + cycle) % cycle;
  return since <= stops[i].leave - stops[i].arrive ? 0 : cycle - since;
}
