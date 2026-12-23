import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeGame, readSave, replay, writeSave } from '../site/js/core/game/game.js';
import { makePath, makeRoutes } from '../site/js/core/game/route.js';
import { cardOf, goalOf, levelOf, newState, reduce } from '../site/js/core/game/rules.js';
import { rng } from '../site/js/core/geom.js';

const book = JSON.parse(readFileSync('site/plan/game.json', 'utf8'));
const TOWN = 'Vanier';
const RESULTS = { race: ['won', 'placed', 'lost', 'sly', 'spotted'] };
const placesOf = (rule) =>
  Object.fromEntries(
    ['giver', ...Object.keys(rule.places)].map((key, i) => [
      key,
      { x: i * 100, z: 0, name: key, town: TOWN, metres: 400 },
    ]),
  );
const rich = (more) => ({ ...newState(book), money: 60, leads: Object.keys(book.jobs), ...more });
const meet = (id, variant = book.jobs[id].variants[0].id) => ({
  ...{ type: 'meet', job: id, variant, places: placesOf(book.jobs[id]), town: TOWN },
});
const here = { seen: 1, town: TOWN };
const run = (state, ...events) => events.reduce((s, e) => reduce(book, s, e).state, state);

function moves(state) {
  const card = cardOf(book, state, TOWN);
  const out = (card?.choices ?? []).flatMap((c, i) => (c.on ? [{ type: 'choose', i, ...here }] : []));
  if (!state.job) return out;
  const stage = book.jobs[state.job.id].stages[state.job.stage];
  if (stage.go) out.push({ type: 'reach', place: state.job.aim, cargo: true, ...here });
  if (stage.task) out.push(...RESULTS[stage.task].map((result) => ({ type: 'result', result, ...here })));
  if (stage.risky) out.push({ type: 'caught', town: TOWN });
  out.push({ type: 'drop' });
  return out;
}
function endsOf(id, variant) {
  const found = new Set();
  const seen = new Set();
  const queue = [run(rich(), meet(id, variant))];
  while (queue.length) {
    const state = queue.pop();
    const key = JSON.stringify([state.job?.stage, state.job?.aim]);
    if (!state.job || seen.has(key)) continue;
    seen.add(key);
    for (const event of moves(state)) {
      const next = reduce(book, state, event);
      for (const e of next.effects) if (e.do === 'end') found.add(e.end);
      queue.push(next.state);
    }
  }
  return found;
}

function wander(seed, steps) {
  const random = rng(seed);
  const any = (list) => list[Math.floor(random() * list.length)];
  const game = makeGame(book);
  const ledger = [];
  const jobs = Object.keys(book.jobs);
  for (let i = 0; i < steps; i++) {
    const { state } = game;
    const job = any(jobs);
    const seen = random() < 0.5 ? 0 : 2;
    const event = any([
      ...moves(state).map((e) => ('seen' in e ? { ...e, seen } : e)),
      meet(job, any(book.jobs[job].variants).id),
      { type: 'tick', dt: random() * 5, effort: random() < 0.3 ? 1 : 0, rest: false, hidden: random() < 0.6 },
      { type: 'pay', what: any(Object.keys(book.fares)) },
      { type: 'buy', what: any(Object.keys(book.things)) },
      { type: 'order', what: any(Object.keys(book.food)) },
      { type: 'wrong', what: any(Object.keys(book.wrongs)), seen, town: TOWN },
      { type: 'right', what: any(Object.keys(book.wrongs)), seen, town: TOWN },
      { type: 'caught', town: TOWN },
      { type: 'worked', seen: 1, town: TOWN },
      { type: 'coat' },
    ]);
    const before = state;
    const effects = game.send(event);
    ledger.push({ event, before, after: game.state, effects });
  }
  return { game, ledger };
}
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

describe('every job in the data', () => {
  it.each(Object.entries(book.jobs).flatMap(([id, job]) => job.variants.map((v) => [id, v.id])))(
    '%s, %s: can be finished in each of its ways',
    (id, variant) => {
      expect([...endsOf(id, variant)].sort()).toEqual(Object.keys(book.jobs[id].ends).sort());
    },
  );

  it.each(Object.entries(book.jobs))('%s: has an honest and a crooked way, and they pay differently', (_, job) => {
    const ends = Object.values(job.ends).filter((e) => e.say || e.pay || job.variants[0].ends);
    const standing = ends.map((e) => e.standing ?? 0);
    expect(Math.max(...standing)).toBeGreaterThan(0);
    expect(Math.min(...standing)).toBeLessThan(0);
    expect(new Set(ends.map((e) => e.pay ?? 0)).size).toBeGreaterThan(2);
  });

  it('leaves no blank in what people say', () => {
    for (const [id, job] of Object.entries(book.jobs))
      for (const v of job.variants)
        for (const stage of Object.keys(job.stages)) {
          const state = run(rich(), meet(id, v.id));
          state.job.stage = stage;
          const card = cardOf(book, state, TOWN);
          const words = [card.say, ...card.choices.map((c) => c.text), goalOf(book, state).text].join(' ');
          expect(words.replace(/\{(n|aim)\}/g, ''), `${id} ${v.id} ${stage}`).not.toMatch(/[{}]|undefined/);
        }
  });

  it('names people, places and jobs that exist', () => {
    for (const job of Object.values(book.jobs)) {
      expect(book.people).toHaveProperty(job.giver);
      for (const e of [...Object.values(job.ends), ...job.variants.flatMap((v) => Object.values(v.ends ?? {}))]) {
        for (const who of [e.who, ...Object.keys(e.trust ?? {})]) if (who) expect(book.people).toHaveProperty(who);
        for (const id of e.opens ?? []) expect(book.jobs).toHaveProperty(id);
      }
    }
  });
});

describe('money', () => {
  it('never appears from nowhere, and is never less than nothing', () => {
    for (const seed of SEEDS)
      for (const { event, before, after, effects } of wander(seed, 700).ledger) {
        const moved = effects.filter((e) => e.do === 'money').reduce((sum, e) => sum + e.by, 0);
        expect(after.money - before.money).toBe(moved);
        expect(after.money).toBeGreaterThanOrEqual(0);
        if (moved > 0) {
          expect(['choose', 'reach', 'result', 'caught', 'drop']).toContain(event.type);
          expect(effects.some((e) => e.do === 'end')).toBe(true);
        }
      }
  });

  it('pays less when you are late, and by the barrel', () => {
    const late = run(rich(), meet('parcels', 'cake'), { type: 'choose', i: 0, ...here });
    const wait = { type: 'tick', dt: 999, effort: 0, rest: false, hidden: true };
    const reach = (place) => ({ type: 'reach', place, cargo: true, ...here });
    expect(run(late, reach('to')).money).toBeGreaterThan(run(late, wait, reach('to')).money);
    const night = run(rich(), meet('syrup'), { type: 'choose', i: 0, ...here }, reach('load'));
    const paid = (state) => run(state, reach('buyer')).money - 60;
    expect(paid(run(night, { type: 'spill', share: 0.5 }))).toBe(paid(night) / 2);
  });
});

describe('standing', () => {
  it('changes only when somebody sees', () => {
    for (const seed of SEEDS)
      for (const { event, before, after, effects } of wander(seed, 700).ledger) {
        const moved = effects.filter((e) => e.do === 'standing');
        if (!moved.length) expect(after.standing).toEqual(before.standing);
        if (['wrong', 'right'].includes(event.type) && !event.seen) expect(after.standing).toEqual(before.standing);
        for (const v of Object.values(after.standing)) expect(Math.abs(v)).toBeLessThanOrEqual(100);
      }
  });

  it('is kept by the town where it happened', () => {
    const state = run(newState(book), { type: 'wrong', what: 'fare', seen: 3, town: 'Blair' });
    expect(state.standing).toEqual({ Blair: book.wrongs.fare.standing });
  });
});

describe('attention', () => {
  const wanted = run(newState(book), ...Array(4).fill({ type: 'wrong', what: 'bike', ...here }));
  const wait = (dt, hidden) => Array(dt).fill({ type: 'tick', dt: 1, effort: 0, rest: false, hidden });

  it('has three levels, and only for what was seen', () => {
    expect(levelOf(wanted)).toBe(3);
    expect(levelOf(run(newState(book), { type: 'wrong', what: 'bike', seen: 0, town: TOWN }))).toBe(0);
  });

  it('fades out of sight, and not in sight', () => {
    expect(run(wanted, ...wait(60, false)).heat).toBe(wanted.heat);
    expect(run(wanted, ...wait(30, true)).heat).toBeLessThan(wanted.heat);
    expect(run(wanted, ...wait(120, true)).heat).toBe(0);
  });

  it('drops a level when you put it right, or turn your jacket where nobody looks', () => {
    expect(levelOf(run(wanted, { type: 'right', what: 'bike', ...here }))).toBe(2);
    const dressed = { ...wanted, things: ['jacket'] };
    expect(levelOf(run(dressed, ...wait(1, true), { type: 'coat' }))).toBe(2);
    expect(levelOf(run(dressed, ...wait(1, false), { type: 'coat' }))).toBe(3);
  });
});

describe('caught', () => {
  it('always ends in something you can play', () => {
    for (const seed of SEEDS)
      for (const { after } of wander(seed, 250).ledger) {
        const stopped = run({ ...after, stop: null, chore: null }, { type: 'caught', town: TOWN });
        const ways = cardOf(book, stopped, TOWN).choices.flatMap((c, i) => (c.on ? [i] : []));
        expect(ways.length).toBeGreaterThan(0);
        for (const i of ways) {
          let next = run(stopped, { type: 'choose', i, ...here });
          expect(next.stop).toBeNull();
          expect(next.heat).toBe(0);
          for (let k = 0; next.chore; k++) {
            expect(k).toBeLessThan(book.chores.size);
            next = run(next, { type: 'worked', ...here });
          }
          expect(next.money).toBeGreaterThanOrEqual(0);
        }
      }
  });

  it('takes the barrels, and people warm to you when you work it off', () => {
    const night = run(rich(), meet('syrup'), { type: 'choose', i: 0, ...here });
    const loaded = run(night, { type: 'reach', place: 'load', cargo: true, ...here });
    const caught = run(loaded, { type: 'caught', town: TOWN });
    expect(caught.job).toBeNull();
    const working = run(caught, { type: 'choose', i: 1, ...here });
    const after = run(working, ...Array(book.chores.size).fill({ type: 'worked', ...here }));
    expect(after.standing[TOWN]).toBeGreaterThan(caught.standing[TOWN]);
  });
});

describe('the log', () => {
  it('replays to the same state', () => {
    for (const seed of SEEDS) {
      const { game } = wander(seed, 900);
      const { from, events } = game.log;
      expect(replay(book, from, structuredClone(events))).toEqual(game.state);
    }
  });

  it('starts again from later when it grows long, and still replays', () => {
    const { game } = wander(9, 6500);
    expect(game.log.events.length).toBeLessThan(6000);
    expect(replay(book, game.log.from, game.log.events)).toEqual(game.state);
  });
});

describe('a saved game', () => {
  it('comes back with your money and standing, without the job in hand', () => {
    const { game } = wander(3, 300);
    const back = readSave(book, writeSave(game.state));
    expect(back).toMatchObject({ money: game.state.money, standing: game.state.standing, job: null, stop: null });
  });

  it.each([null, '', '{', '7', '{"v":0}', '{"v":1,"money":"lots"}', '{"v":1,"money":null}', '{"v":1,"leads":{}}'])(
    'is a new game when it cannot be read: %s',
    (text) => expect(readSave(book, text)).toBeNull(),
  );

  it('drops jobs and things that no longer exist', () => {
    const back = readSave(book, JSON.stringify({ ...newState(book), leads: ['gone'], things: ['sword', 'bell'] }));
    expect(back.leads).toEqual(book.start.leads);
    expect(back.things).toEqual(['bell']);
  });
});

describe('ways through the streets', () => {
  const free = (margin) => (x, z) => !(Math.abs(z - 30) < 3 + margin && x < 40 + margin);
  const routes = makeRoutes({ open: free(1.5) });

  it('goes round a wall and never through it', () => {
    const path = makePath(routes.find({ x: 0, z: 0 }, { x: 0, z: 60 }));
    expect(path.length).toBeGreaterThan(90);
    for (let s = 0; s < path.length; s++) expect(free(0)(path.at(s).x, path.at(s).z)).toBe(true);
    expect(path.at(path.length)).toMatchObject({ x: 0, z: 60 });
  });

  it('says so when there is no way', () => {
    const ring = (x, z) => Math.abs(Math.hypot(x, z) - 30) > 4;
    expect(makeRoutes({ open: ring }).find({ x: 0, z: 0 }, { x: 80, z: 0 })).toBeNull();
  });
});
