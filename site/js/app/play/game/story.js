import { makeGame, readSave, writeSave } from '../../../core/game/game.js';
import { makeRoutes } from '../../../core/game/route.js';
import { cardOf, fill, goalOf, levelOf } from '../../../core/game/rules.js';
import { $ } from '../../dom.js';
import { makeCast } from './cast.js';
import { makeChore } from './chore.js';
import { makeEyes } from './eyes.js';
import { makeHud } from './hud.js';
import { makeKit } from './kit.js';
import { makePlaces } from './places.js';
import { makeRace } from './race.js';
import { makeWardens } from './wardens.js';

const SAVE = 'ottawa-3000-game';
const TICK = 0.1;
const TALK = 2.8;
const HERE = 6.5;
const AWAY = 10;
const STALE = 1500;
const STATION = 16;
const RIDE = 1500;
const SHOWN = 3;
const INSPECTOR = 0.3;
const { hypot, sin, cos, atan2, round, max, ceil } = Math;
const TASKS = { race: makeRace };

function store() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
const tens = (metres) => `${round(metres / 10) * 10} m`;

export function makeStory({ book, towns, G, world, scene, cam, city, me, placeName, hour, night, tell, bell, move }) {
  const { B, lots, folk } = world;
  const random = Math.random;
  const disk = store();
  const read = () => {
    try {
      return disk?.getItem(SAVE) ?? null;
    } catch {
      return null;
    }
  };
  const game = makeGame(book, readSave(book, read()) ?? undefined);
  const places = makePlaces({ G, B, lots, city, towns, placeName, random });
  const cast = makeCast({ folk, cam, host: $('#tags'), city });
  const kit = makeKit(scene);
  const eyes = makeEyes({ folk, city });
  const routes = makeRoutes({ open: places.free });
  const wardens = makeWardens({ cast, city, routes, book, random, whistle: () => bell(2600, 0.06) });
  const givers = new Map();
  let task = null;
  let chore = null;
  let follow = null;
  let menu = null;
  let since = 0;
  let glance = 0;
  let seen = 0;
  let hidden = true;
  let inside = null;
  let unpaid = false;
  let busy = false;
  let share = 1;
  let shown = 0;
  let saving = 0;

  const dark = () => hour() === 'midnight' || hour() === 'twilight';
  const town = () => places.townAt(me.x, me.z);
  const person = (id) => (id ? (book.people[id] ?? null) : null);

  function save() {
    clearTimeout(saving);
    saving = setTimeout(() => {
      try {
        disk?.setItem(SAVE, writeSave(game.state));
      } catch {
        return;
      }
    }, 800);
  }
  const hud = makeHud({
    host: $('#game'),
    onPick: pick,
    onDrop: drop,
    onOpen: (on = true) => hud.open(on),
    onRestart() {
      endTask();
      chore?.drop();
      chore = null;
      wardens.clear();
      for (const id of givers.keys()) cast.drop(id);
      givers.clear();
      game.restart();
      follow = menu = null;
      unpaid = false;
      save();
      hud.open(false);
      tell('Twelve dollars. Good shoes. Again.');
    },
  });

  function endTask() {
    task?.end();
    task = null;
  }
  const on = {
    money: ({ by, why }) => hud.toast(`${by > 0 ? '+' : '−'}${Math.abs(by)} $ · ${why}`, by > 0 ? 'good' : ''),
    standing: ({ by, town: where, why }) =>
      hud.toast(`${where} ${by > 0 ? '+' : '−'}${Math.abs(by)} · ${why}`, by > 0 ? 'good' : 'bad'),
    say({ who, text }) {
      if (!who || !cast.say(who, text)) tell(text);
    },
    stage({ job, stage }) {
      endTask();
      const { task: kind } = book.jobs[job].stages[stage];
      share = 1;
      inside = null;
      if (!kind) return;
      const at = game.state.job.places;
      task = TASKS[kind]({
        ...{ places: at, cast, routes, random, tell },
        done: (result) => send({ type: 'result', result, seen, town: town() }),
      });
    },
    end({ job }) {
      endTask();
      forget(job);
    },
    night: () => dark() || night(),
    caught() {
      bell(1300, 0.1);
    },
    worked: startChore,
    freed() {
      wardens.clear();
      chore?.end();
      chore = null;
    },
  };
  function send(event) {
    const effects = game.send(event);
    for (const effect of effects) on[effect.do](effect);
    if (effects.length) save();
    return effects;
  }

  function forget(job) {
    const giver = givers.get(job);
    if (!giver) return;
    givers.delete(job);
    const { giver: id } = book.jobs[job];
    giver.gone = true;
    setTimeout(() => {
      if (![...givers.values()].some((g) => g.id === id)) cast.drop(id);
    }, 14000);
  }
  function stand() {
    const { job, leads } = game.state;
    for (const [id, g] of givers)
      if (!job && hypot(g.x - me.x, g.z - me.z) > STALE) {
        cast.drop(g.id);
        givers.delete(id);
      }
    const missing = leads.find((id) => !givers.has(id) && job?.id !== id);
    if (!missing || job) return;
    const { giver: id, at } = book.jobs[missing];
    const taken = [...givers.values(), me];
    const place = places.find(at, me, taken);
    if (!place) return;
    const yaw = place.yaw ?? atan2(me.x - place.x, me.z - place.z);
    cast.put(id, { ...person(id), ...place, name: person(id).name, yaw, pointed: true });
    givers.set(missing, { ...place, yaw, id });
  }

  function meet(job, giver) {
    const rule = book.jobs[job];
    const { used } = game.state;
    const fresh = rule.variants.filter((v) => !used.includes(`${job}:${v.id}`));
    const from = fresh.length ? fresh : rule.variants;
    const variant = from[Math.floor(random() * from.length)].id;
    const found = places.resolve(rule.places, giver);
    if (!found) {
      cast.say(giver.id, 'Not today. Demain, peut-être.');
      forget(job);
      return;
    }
    send({ type: 'meet', job, variant, places: found, town: town() });
  }
  function talk(c) {
    c.yaw = atan2(me.x - c.x, me.z - c.z);
    const [job, giver] = [...givers].find(([, g]) => g.id === c.id) ?? [];
    if (job && !game.state.job) meet(job, giver);
    else send({ type: 'greet', who: c.id, town: town() });
  }

  function card() {
    if (menu) return menu;
    const { state } = game;
    const now = cardOf(book, state, town());
    if (now) {
      const aim = state.job?.aim;
      if (now.kind === 'job' && !now.choices.length && !now.say && task) return null;
      return {
        ...now,
        who: person(now.who),
        choices: now.choices.map((c) => ({
          ...{ text: c.text, on: c.on, chosen: Boolean(c.choice.aim) && c.choice.aim === aim },
          note: c.choice.aim
            ? tens(hypot(state.job.places[c.choice.aim].x - me.x, state.job.places[c.choice.aim].z - me.z))
            : '',
        })),
      };
    }
    if (chore || givers.size < 2) return null;
    return {
      ...{ kind: 'leads', who: null, say: 'Who to see', sums: [] },
      choices: leads().map(([id, g]) => ({
        ...{ text: person(g.id).name, on: true, chosen: id === following()?.[0] },
        note: tens(hypot(g.x - me.x, g.z - me.z)),
      })),
    };
  }
  const leads = () => [...givers].slice(-SHOWN);
  const following = () => leads().find(([id]) => id === follow) ?? leads()[0];

  function pick(i) {
    if (menu) {
      const { go } = menu.choices[i] ?? {};
      if (!menu.choices[i]?.on) return;
      menu = null;
      go?.();
      return;
    }
    if (cardOf(book, game.state, town())) send({ type: 'choose', i, seen, town: town() });
    else if (leads()[i]) follow = leads()[i][0];
  }
  function drop() {
    if (game.state.job) send({ type: 'drop' });
  }

  function target() {
    if (chore) return { ...chore.target, text: chore.text };
    if (task) return { ...task.target, text: fill(goalOf(book, game.state)?.text ?? '', task.words), rank: task.rank };
    const goal = goalOf(book, game.state);
    if (goal?.place) return { ...goal.place, text: goal.text, left: goal.left };
    if (game.state.job) return null;
    const [id, giver] = following() ?? [];
    return giver ? { x: giver.x, z: giver.z, text: book.jobs[id].lead } : null;
  }

  function fade(text, then) {
    busy = true;
    $('#fade').textContent = text;
    $('#fade').classList.add('on');
    setTimeout(() => {
      then();
      busy = false;
      $('#fade').classList.remove('on');
    }, 1500);
  }
  function startChore() {
    wardens.clear();
    const { left } = game.state.chore;
    const snowy = city.snowy();
    const at = places.find({ kind: 'lawn', from: 0, to: 700 }, me) ?? places.settle(me.x, me.z) ?? { x: me.x, z: me.z };
    fade(snowy ? 'You are walked to the rink. It is not far.' : 'You are walked to the commons. It is not far.', () => {
      move(at.x, at.z + 3);
      chore = makeChore({
        ...{ at, snowy, cast, random, tell, left },
        worked: () => send({ type: 'worked', seen: 1, town: town() }),
      });
    });
  }

  function ride(from, to, paid) {
    menu = null;
    if (paid) {
      if (game.state.money < book.fares.metro.cost) return tell(book.words.broke);
      send({ type: 'pay', what: 'metro' });
    } else send({ type: 'wrong', what: 'fare', seen, town: town() });
    task?.metro?.(seen);
    fade(`${from.name} → ${to.name}`, () => {
      wardens.clear();
      move(to.x, to.z);
      tell(`${to.name}. Attention à la marche.`);
    });
  }
  function platform(from) {
    const goal = target();
    const others = places.stations.filter((s) => s !== from);
    const to = (p) => (s) => hypot(s.x - p.x, s.z - p.z);
    const closest = (p, not = []) =>
      others.filter((s) => !not.includes(s)).reduce((a, b) => (to(p)(b) < to(p)(a) ? b : a));
    const ahead = { x: me.x + sin(me.yaw) * RIDE, z: me.z + cos(me.yaw) * RIDE };
    const stops = [];
    if (goal && hypot(goal.x - me.x, goal.z - me.z) > 250) stops.push(closest(goal));
    while (stops.length < 2) stops.push(closest(ahead, stops));
    menu = {
      ...{ kind: 'metro', who: null, say: `${from.name}. Where to? Où ça?`, sums: [], from },
      choices: [
        ...stops.map((s) => ({
          ...{ text: s.name, note: `${book.fares.metro.cost} $`, on: game.state.money >= book.fares.metro.cost },
          go: () => ride(from, s, true),
        })),
        {
          text: `Jump the gate, to ${stops[0].name}`,
          on: true,
          note: seen ? `${seen} looking` : 'nobody looking',
          go: () => ride(from, stops[0], false),
        },
      ],
    };
  }

  function risk() {
    const goal = goalOf(book, game.state);
    return Boolean(goal?.risky);
  }
  function lookAround(dt) {
    glance -= dt;
    if (glance > 0) return;
    glance = 0.25;
    seen = me.tram ? 1 : eyes.count(me, dark(), [me, ...cast.all.values()]);
  }
  function arrive() {
    const { state } = game;
    const goal = goalOf(book, state);
    if (!goal?.place || me.tram || state.stop || state.after) return;
    const near = hypot(goal.place.x - me.x, goal.place.z - me.z) < HERE;
    const key = near ? `${state.job.stage} ${goal.aim} ${me.bike && me.cargo}` : null;
    if (key === inside) return;
    inside = key;
    if (key) send({ type: 'reach', place: goal.aim, seen, town: goal.place.town, cargo: Boolean(me.bike && me.cargo) });
  }
  function leaveTalk() {
    const { state } = game;
    if (menu?.from && hypot(menu.from.x - me.x, menu.from.z - me.z) > STATION + 6) menu = null;
    const now = cardOf(book, state, town());
    if (now?.kind !== 'talk') return;
    const { giver } = state.job.places;
    if (hypot(giver.x - me.x, giver.z - me.z) > AWAY) drop();
  }
  function notebook() {
    const { state } = game;
    return {
      aim: 'Money, work, and what people say when you have left the room.',
      jobs: [...givers].map(([id, g]) => ({
        name: person(g.id).name,
        text: `${book.jobs[id].lead} ${tens(hypot(g.x - me.x, g.z - me.z))}, ${g.name}.`,
      })),
      people: state.met
        .filter((id) => book.people[id])
        .map((id) => ({ ...person(id), mood: trustWord(state.trust[id] ?? 0) })),
      towns: Object.entries(state.standing).map(([name, standing]) => ({ name, standing })),
      things: state.things.map((id) => book.things[id].name),
      diary: state.diary,
    };
  }
  const trustWord = (v) =>
    v > 25 ? 'Would lend you a key.' : v > 5 ? 'Likes you.' : v < -20 ? 'Remembers.' : v < -4 ? 'Is being polite.' : '';

  return {
    game,
    cast,
    places,
    routes,
    pick,
    seen: () => seen,
    get held() {
      return Boolean(busy || game.state.stop || task?.held);
    },
    canRun: () => game.state.legs > 0.02,
    target,
    enter() {
      hud.show({ money: game.state.money, legs: 10, level: 0, hidden: true, seen: 0, card: null, book: null });
    },
    leave() {
      kit.hide();
      cast.clear();
      givers.clear();
      wardens.clear();
      endTask();
      chore?.drop();
      chore = null;
      menu = null;
      if (game.state.job) send({ type: 'drop' });
    },
    press(key) {
      if ('123'.includes(key)) pick(Number(key) - 1);
      else if (key === 'j') hud.open(!hud.reading);
      else if (key === 'x') drop();
      else return false;
      return true;
    },
    offers() {
      if (busy || game.state.stop) return [];
      if (chore) return chore.offers(me);
      if (me.tram) return unpaid ? [['f', 'pay the fare after all', payLate, { short: 'Pay' }]] : [];
      const out = [];
      const c = cast.near(me.x, me.z, TALK, (p) => book.people[p.id] && !p.bike);
      const slow = hypot(me.vx, me.vz) < 4;
      if (c && slow && !(game.state.job && cardOf(book, game.state, town())?.kind === 'talk'))
        out.push([
          ...['e', `talk to ${c.name}`, () => talk(c)],
          { kind: 'talk', short: 'Talk', at: [c.x, city.ground(c.x, c.z) + 1.5, c.z] },
        ]);
      return out;
    },
    more() {
      const s = !me.bike && !menu && places.stationNear(me.x, me.z, STATION);
      const at = s && [s.x, city.ground(s.x, s.z) + 2.4, s.z];
      return s ? [['e', `metro, ${s.name}`, () => platform(s), { kind: 'metro', short: 'Metro', at }]] : [];
    },
    fare(kind, pays) {
      if (!pays) {
        unpaid = kind === 'tram';
        send({ type: 'wrong', what: 'fare', seen, town: town() });
        return true;
      }
      if (game.state.money < book.fares[kind].cost) {
        tell(book.words.broke);
        return false;
      }
      send({ type: 'pay', what: kind });
      return true;
    },
    cost: (kind) => book.fares[kind].cost,
    stopped() {
      if (!unpaid || random() > INSPECTOR) return;
      tell('“Billets, s’il vous plaît. Tickets, please.”');
      send({ type: 'wrong', what: 'fare', seen: 1, town: town() });
      send({ type: 'caught', town: town() });
    },
    alight() {
      unpaid = false;
    },
    bump(lost) {
      if (!risk() || lost < 3) return;
      share = max(1 / 6, share - 1 / 6);
      send({ type: 'spill', share });
      tell(`A barrel goes. ${round(share * 6)} left.`);
    },
    update(dt, effort) {
      const { state } = game;
      lookAround(dt);
      since += dt;
      if (since >= TICK) {
        const rest = Boolean(me.tram) || hypot(me.vx, me.vz) < 0.3;
        send({ type: 'tick', dt: round(since * 1000) / 1000, effort, rest, hidden });
        since = 0;
      }
      stand();
      const level = levelOf(state);
      const watch = wardens.update(dt, me, { level, dark: dark(), risky: risk(), halt: Boolean(state.stop) });
      hidden = !watch.seen;
      if (watch.seen && level === 0 && risk()) send({ type: 'wrong', what: 'syrup', seen: 1, town: town() });
      if (watch.caught && level > 0 && !state.stop && !busy) send({ type: 'caught', town: town() });
      if (!state.stop && !busy) task?.update(dt, me);
      if (chore && !chore.update(dt, me)) move(chore.at.x, chore.at.z + 3);
      arrive();
      leaveTalk();
      shown -= dt;
      if (shown > 0) return;
      shown = 0.12;
      hud.show({
        ...{ money: state.money, legs: ceil(state.legs * 10), level: levelOf(state), hidden, seen },
        card: busy ? null : card(),
        book: hud.reading ? notebook() : null,
      });
    },
    draw(n, dt, view) {
      const next = cast.draw(n, dt, me);
      kit.begin();
      if (me.bike && me.cargo && risk()) {
        kit.on(view);
        const left = round(share * 6);
        for (let i = 0; i < left; i++) kit.put('barrel', (i % 2) * 0.32 - 0.16, 0.62, 1.0 + (i >> 1) * 0.31);
      }
      if (chore) drawChore(view);
      kit.end();
      return next;
    },
    label: () => cast.label(me),
  };

  function payLate() {
    if (game.state.money < book.fares.tram.cost) return tell(book.words.broke);
    send({ type: 'pay', what: 'tram' });
    send({ type: 'right', what: 'fare', seen: 1, town: town() });
    unpaid = false;
  }
  function drawChore(view) {
    const y = city.ground(chore.at.x, chore.at.z);
    kit.on({ x: 0, y, z: 0 });
    if (chore.kind === 'chairs')
      for (let i = 0; i < chore.stacked; i++)
        kit.put('chair', chore.at.x + sin(i * 2.1) * 0.03, i * 0.13, chore.at.z, {
          yaw: sin(i * 5) * 0.12,
          tip: i * 0.012,
        });
    for (const item of chore.items) {
      if (item.state !== 'out') continue;
      if (chore.kind === 'chairs') kit.put('chair', item.x, 0, item.z, { yaw: item.yaw });
      else kit.put('heap', item.x, 0, item.z, { yaw: item.yaw, size: 0.4 + (item.size ?? 1) * 0.8 });
    }
    kit.on(view);
    if (chore.held) kit.put('chair', 0, 2.22, 0.02, { tip: Math.PI, roll: 0.08 });
    if (chore.kind === 'snow') kit.put('shovel', 0.3, 0.1, 0.35, { tip: 0.5 + sin(chore.swing * 11) * 0.7 });
  }
}
