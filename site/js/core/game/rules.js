/** @typedef {{ x: number, z: number, name: string, town: string, metres: number }} Place */
/** @typedef {{ standing?: number, below?: number, money?: number, trust?: [string, number], thing?: string, fact?: string }} Need */
/** @typedef {{ text: string, to?: string, aim?: string, cost?: number, need?: Need, stop?: string }} Choice */
/**
 * @typedef {{
 *   who?: string, say?: string, goal?: string, go?: Record<string, string>, timed?: string, bike?: 'cargo',
 *   task?: string, on?: Record<string, string>, choices?: Choice[], risky?: boolean, load?: string,
 * }} Stage
 */
/**
 * @typedef {{
 *   pay?: number, tip?: number, standing?: number, seen?: 'them' | 'street', why?: string, trust?: Record<string, number>,
 *   heat?: number, who?: string, say?: string, opens?: string[], note?: string, legs?: number, thing?: string,
 * }} End
 */
/** @typedef {{ kind: string, from: number, to: number, near?: string, count?: number }} PlaceRule */
/** @typedef {{ id: string, words: Record<string, string>, ends?: Record<string, End>, away?: number }} Variant */
/**
 * @typedef {{
 *   name: string, giver: string, lead: string, first: string, again?: boolean, night?: boolean, need?: Need, at: PlaceRule,
 *   places: Record<string, PlaceRule>, stages: Record<string, Stage>, ends: Record<string, End>, variants: Variant[],
 * }} Job
 */
/** @typedef {{ name: string, standing: number, heat: number, fine: number, right?: string, mend?: number }} Wrong */
/** @typedef {{ name: string, cost: number, about: string, needs?: string }} Thing */
/** @typedef {{ name: string, cost: number, legs: number }} Food */
/** @typedef {{ name: string, title: string, look: number, coat: string, hello: string[], warm: string[], cold: string[], facts?: Record<string, string> }} Person */
/**
 * @typedef {{
 *   start: { money: number, leads: string[] }, fares: Record<string, { name: string, cost: number }>,
 *   wrongs: Record<string, Wrong>, things: Record<string, Thing>, food: Record<string, Food>,
 *   people: Record<string, Person>, jobs: Record<string, Job>, chores: { size: number, standing: number, why: string },
 *   words: Record<string, string>,
 * }} Book
 */
/**
 * @typedef {{
 *   id: string, variant: string, stage: string, places: Record<string, Place>, aim: string | null,
 *   left: number | null, late: boolean, share: number,
 * }} Open
 */
/** @typedef {{ who: string | null, say: string, sums: string[], left: number }} After */
/**
 * @typedef {{
 *   v: number, clock: number, money: number, legs: number, heat: number, calm: number,
 *   things: string[], coat: number, standing: Record<string, number>, trust: Record<string, number>, met: string[],
 *   leads: string[], used: string[], facts: string[], diary: string[],
 *   job: Open | null, after: After | null, tab: { food: string, cost: number } | null,
 *   marks: { what: string, fine: number }[], stop: { fine: number } | null, chore: { left: number } | null,
 * }} State
 */
/**
 * @typedef {{ type: 'tick', dt: number, effort: number, rest: boolean, hidden: boolean }
 *   | { type: 'meet', job: string, variant: string, places: Record<string, Place>, town: string }
 *   | { type: 'greet', who: string }
 *   | { type: 'choose', i: number, seen: number, town: string }
 *   | { type: 'reach', place: string, seen: number, town: string, cargo: boolean }
 *   | { type: 'result', result: string, seen: number, town: string, share?: number }
 *   | { type: 'spill', share: number }
 *   | { type: 'drop' }
 *   | { type: 'pay', what: string }
 *   | { type: 'buy', what: string }
 *   | { type: 'order', what: string }
 *   | { type: 'wrong', what: string, seen: number, town: string }
 *   | { type: 'right', what: string, seen: number, town: string }
 *   | { type: 'coat' }
 *   | { type: 'caught', town: string }
 *   | { type: 'worked', seen: number, town: string }} GameEvent
 */
/**
 * @typedef {{ do: 'money', by: number, why: string }
 *   | { do: 'standing', by: number, now: number, town: string, why: string }
 *   | { do: 'say', who: string | null, text: string }
 *   | { do: 'stage', job: string, stage: string }
 *   | { do: 'end', job: string, end: string }
 *   | { do: 'caught' | 'freed' | 'worked' | 'night' }} Effect
 */
/** @typedef {{ book: Book, state: State, out: Effect[], town: string, seen: number }} Turn */

const { round, max, min } = Math;
const PACE = { door: 4.4, cargo: 3.4 };
const GRACE = 30;
const TIRE = 1 / 80;
const REST = 1 / 26;
const EASE = 1 / 110;
const COOL = 1 / 24;
const LEVELS = 3;
const AFTER = 16;
const DIARY = 30;
const MOST_FINE = 24;
const PARDON = 25;

/** @type {(v: number, low: number, high: number) => number} */
const clamp = (v, low, high) => max(low, min(high, v));
/** @type {(by: number) => string} */
const signed = (by) => (by > 0 ? `+${by}` : `−${-by}`);

/**
 * @param {string} text
 * @param {Record<string, string>} words
 */
export const fill = (text, words) => text.replace(/\{(\w+)\}/g, (all, key) => words[key] ?? all);

/**
 * @param {Book} book
 * @returns {State}
 */
export const newState = (book) => ({
  v: 1,
  clock: 0,
  money: book.start.money,
  legs: 1,
  heat: 0,
  calm: 0,
  things: [],
  coat: 0,
  standing: {},
  trust: {},
  met: [],
  leads: [...book.start.leads],
  used: [],
  facts: [],
  diary: [],
  job: null,
  after: null,
  tab: null,
  marks: [],
  stop: null,
  chore: null,
});

/** @param {State} state */
export const levelOf = (state) => Math.ceil(max(0, min(state.heat, LEVELS) - 1e-6));

/**
 * @param {Book} book
 * @param {Open} job
 */
export function variantOf(book, job) {
  const { variants } = book.jobs[job.id];
  return variants.find((v) => v.id === job.variant) ?? variants[0];
}

/**
 * @param {Book} book
 * @param {Open} job
 * @returns {Record<string, string>}
 */
function wordsOf(book, job) {
  const names = Object.fromEntries(Object.entries(job.places).map(([key, place]) => [key, place.name]));
  return { ...names, ...variantOf(book, job).words };
}

/**
 * @param {Book} book
 * @param {Open} job
 * @param {string} end
 * @returns {End}
 */
const endOf = (book, job, end) => ({ ...book.jobs[job.id].ends[end], ...variantOf(book, job).ends?.[end] });

/**
 * @param {State} state
 * @param {Need | undefined} need
 * @param {string} town
 */
function meets(state, need, town) {
  if (!need) return true;
  const here = state.standing[town] ?? 0;
  return (
    here >= (need.standing ?? -100) &&
    here <= (need.below ?? 100) &&
    state.money >= (need.money ?? 0) &&
    (!need.trust || (state.trust[need.trust[0]] ?? 0) >= need.trust[1]) &&
    (!need.thing || state.things.includes(need.thing)) &&
    (!need.fact || state.facts.includes(need.fact))
  );
}

/**
 * @param {Turn} turn
 * @param {number} by
 * @param {string} why
 */
function cash({ state, out }, by, why) {
  if (!by) return true;
  if (state.money + by < 0) return false;
  state.money += by;
  out.push({ do: 'money', by, why });
  return true;
}

/**
 * @param {Turn} turn
 * @param {number} by
 * @param {string} why
 */
function judge({ state, out, town, seen }, by, why) {
  if (!seen || !by) return 0;
  const was = state.standing[town] ?? 0;
  const now = clamp(was + by, -100, 100);
  if (now === was) return 0;
  state.standing[town] = now;
  out.push({ do: 'standing', by: now - was, now, town, why });
  return now - was;
}

/**
 * @param {State} state
 * @param {string} text
 */
function note(state, text) {
  state.diary = [text, ...state.diary].slice(0, DIARY);
}

/**
 * @param {Turn} turn
 * @param {number} by
 */
function warm({ state, seen }, by) {
  if (!seen || !by) return;
  state.heat = clamp(state.heat + by, 0, LEVELS);
  state.calm = 0;
}

/**
 * @param {Turn} turn
 * @param {string} end
 */
function finish(turn, end) {
  const { book, state, out } = turn;
  const { job } = state;
  if (!job) return;
  const rule = book.jobs[job.id];
  const e = endOf(book, job, end);
  const words = wordsOf(book, job);
  const witnessed = { ...turn, seen: e.seen === 'them' ? 1 : turn.seen };
  const pay = round((e.pay ?? 0) * (job.late && (e.pay ?? 0) > 0 ? 0.6 : 1) * job.share);
  const tip = job.late ? 0 : (e.tip ?? 0);
  const why = fill(e.why ?? rule.name, words);
  const paid = cash(turn, max(-state.money, pay + tip), why) ? max(-state.money, pay + tip) : 0;
  const by = judge(witnessed, e.standing ?? 0, why);
  warm(witnessed, e.heat ?? 0);
  for (const [who, trust] of Object.entries(e.trust ?? {}))
    state.trust[who] = clamp((state.trust[who] ?? 0) + trust, -100, 100);
  if (e.legs) state.legs = clamp(state.legs + e.legs, 0, 1);
  if (e.thing && !state.things.includes(e.thing)) state.things.push(e.thing);
  if (e.say || e.pay || by) {
    state.after = {
      who: e.who ?? null,
      say: fill(e.say ?? '', words),
      sums: [paid && `${signed(paid)} $`, by && `${turn.town} ${signed(by)}`, job.late && 'late'].filter(
        (s) => typeof s === 'string',
      ),
      left: AFTER,
    };
    state.facts.push(`${job.id}:${end}`, `${job.variant}:${end}`);
    state.used.push(`${job.id}:${job.variant}`);
    note(state, fill(e.note ?? e.why ?? rule.name, words));
  }
  for (const id of e.opens ?? []) if (!state.leads.includes(id)) state.leads.push(id);
  const spent = !rule.again && rule.variants.every((v) => state.used.includes(`${job.id}:${v.id}`));
  if (spent) state.leads = state.leads.filter((id) => id !== job.id);
  state.job = null;
  out.push({ do: 'end', job: job.id, end });
}

/**
 * @param {Turn} turn
 * @param {string} to
 */
function enter(turn, to) {
  const { book, state, out } = turn;
  const { job } = state;
  if (!job) return;
  if (to.startsWith('#')) {
    finish(turn, to.slice(1));
    return;
  }
  const stage = book.jobs[job.id].stages[to];
  job.stage = to;
  const aims = Object.keys(stage.go ?? {});
  if (!job.aim || !aims.includes(job.aim)) job.aim = aims[0] ?? null;
  if (stage.timed) job.left = job.places[stage.timed].metres / (stage.bike ? PACE.cargo : PACE.door) + GRACE;
  else if (!stage.go) job.left = null;
  out.push({ do: 'stage', job: job.id, stage: to });
}

/**
 * @param {Book} book
 * @param {State} state
 * @param {string} town
 * @returns {{ text: string, on: boolean, choice: Choice }[]}
 */
function stopChoices(book, state, town) {
  const fine = state.stop?.fine ?? 0;
  const kind = (state.standing[town] ?? 0) >= PARDON;
  return [
    { text: `Pay ${fine} $`, on: state.money >= fine, choice: { text: '', stop: 'pay' } },
    { text: book.words.work, on: true, choice: { text: '', stop: 'work' } },
    ...(kind ? [{ text: book.words.explain, on: true, choice: { text: '', stop: 'explain' } }] : []),
  ];
}

/**
 * @param {Book} book
 * @param {State} state
 * @returns {{ text: string, on: boolean, choice: Choice }[]}
 */
function tabChoices(book, state) {
  const cost = state.tab?.cost ?? 0;
  return [
    state.money >= cost
      ? { text: `Pay ${cost} $`, on: true, choice: { text: '', stop: 'settle' } }
      : { text: book.words.wash, on: true, choice: { text: '', stop: 'wash' } },
    { text: book.words.dash, on: true, choice: { text: '', stop: 'dash' } },
  ];
}

/**
 * @param {Book} book
 * @param {State} state
 * @param {string} town
 * @returns {{ kind: string, who: string | null, say: string, sums: string[], choices: { text: string, on: boolean, choice: Choice }[] } | null}
 */
export function cardOf(book, state, town) {
  if (state.stop)
    return {
      ...{ kind: 'stop', who: 'okafor', sums: [], choices: stopChoices(book, state, town) },
      say: fill(book.words.stopped, { fine: `${state.stop.fine}`, why: state.marks.map((m) => m.what).join(', ') }),
    };
  if (state.tab)
    return {
      ...{ kind: 'tab', who: null, sums: [], choices: tabChoices(book, state) },
      say: fill(book.words.eaten, { food: book.food[state.tab.food].name }),
    };
  if (state.after)
    return {
      ...{ kind: 'after', who: state.after.who, say: state.after.say, sums: state.after.sums },
      choices: [{ text: book.words.on, on: true, choice: { text: '', stop: 'on' } }],
    };
  const { job } = state;
  if (!job) return null;
  const stage = book.jobs[job.id].stages[job.stage];
  const words = wordsOf(book, job);
  return {
    kind: stage.go || stage.task ? 'job' : 'talk',
    who: stage.who === 'giver' ? book.jobs[job.id].giver : (stage.who ?? null),
    say: fill(stage.say ?? '', words),
    sums: [],
    choices: (stage.choices ?? []).map((choice) => ({
      text: fill(choice.text, words),
      on: meets(state, choice.need, town) && state.money >= (choice.cost ?? 0),
      choice,
    })),
  };
}

/**
 * @param {Book} book
 * @param {State} state
 */
export function goalOf(book, state) {
  const { job } = state;
  if (!job) return null;
  const stage = book.jobs[job.id].stages[job.stage];
  const place = job.aim ? job.places[job.aim] : null;
  const words = { ...wordsOf(book, job), ...(place && { aim: place.name }) };
  return {
    text: fill(stage.goal ?? book.jobs[job.id].name, words),
    aim: job.aim,
    place,
    left: job.left,
    risky: Boolean(stage.risky),
  };
}

/** @param {Turn} turn */
function settle({ state }) {
  state.heat = 0;
  state.marks = [];
  state.stop = null;
}

/** @type {{ [K in GameEvent['type']]: (turn: Turn, event: Extract<GameEvent, { type: K }>) => void }} */
const handlers = {
  tick({ book, state, out }, { dt, effort, rest, hidden }) {
    state.clock += dt;
    const legs = effort > 0 ? -effort * TIRE : rest ? REST : EASE;
    state.legs = clamp(state.legs + legs * dt, 0, 1);
    state.calm = hidden ? state.calm + dt : 0;
    if (state.heat > 0 && hidden && state.calm > 3) state.heat = max(0, state.heat - dt * COOL);
    if (state.heat === 0) state.marks = [];
    if (state.after) {
      state.after.left -= dt;
      if (state.after.left <= 0) state.after = null;
    }
    const { job } = state;
    if (!job || job.left === null) return;
    job.left -= dt;
    if (job.left > 0 || job.late) return;
    job.late = true;
    out.push({ do: 'say', who: null, text: book.words.late });
  },
  meet(turn, { job: id, variant, places }) {
    const { book, state, out } = turn;
    if (state.job || state.stop || state.chore || !state.leads.includes(id)) return;
    const rule = book.jobs[id];
    if (!meets(state, rule.need, turn.town)) return;
    if (!state.met.includes(rule.giver)) state.met.push(rule.giver);
    state.after = null;
    state.job = { id, variant, stage: rule.first, places, aim: null, left: null, late: false, share: 1 };
    if (rule.night) out.push({ do: 'night' });
    enter(turn, rule.first);
  },
  greet({ book, state, out, town }, { who }) {
    const person = book.people[who];
    const told = Object.entries(person.facts ?? {}).findLast(([fact]) => state.facts.includes(fact));
    const mood = (state.trust[who] ?? 0) + (state.standing[town] ?? 0) / 2;
    const lines = mood > 12 ? person.warm : mood < -12 ? person.cold : person.hello;
    const text = told && !state.met.includes(`${who}:${told[0]}`) ? told[1] : lines[round(state.clock) % lines.length];
    if (told) state.met.push(`${who}:${told[0]}`);
    if (!state.met.includes(who)) state.met.push(who);
    out.push({ do: 'say', who, text });
  },
  choose(turn, { i }) {
    const { book, state, out } = turn;
    const card = cardOf(book, state, turn.town);
    const picked = card?.choices[i];
    if (!picked?.on) return;
    const { choice } = picked;
    const { stop } = choice;
    if (stop === 'on') state.after = null;
    else if (stop === 'pay') {
      cash(turn, -(state.stop?.fine ?? 0), book.words.fined);
      settle(turn);
      out.push({ do: 'freed' });
    } else if (stop === 'work' || stop === 'wash') {
      settle(turn);
      state.tab = null;
      state.chore = { left: book.chores.size };
      out.push({ do: 'worked' });
    } else if (stop === 'explain') {
      judge({ ...turn, seen: 1 }, -5, book.words.pardon);
      settle(turn);
      out.push({ do: 'freed' });
    } else if (stop === 'settle') {
      cash(turn, -(state.tab?.cost ?? 0), book.words.ate);
      state.tab = null;
    } else if (stop === 'dash') {
      state.tab = null;
      handlers.wrong({ ...turn, seen: 1 }, { type: 'wrong', what: 'dash', seen: 1, town: turn.town });
    } else {
      if (choice.cost && !cash(turn, -choice.cost, fill(choice.text, {}))) return;
      if (choice.aim && state.job) state.job.aim = choice.aim;
      if (choice.to) enter(turn, choice.to);
    }
  },
  reach(turn, { place, cargo }) {
    const { book, state, out } = turn;
    const { job } = state;
    if (!job || state.stop || state.chore) return;
    const stage = book.jobs[job.id].stages[job.stage];
    const to = stage.go?.[place];
    if (!to || job.aim !== place) return;
    if (stage.bike === 'cargo' && !cargo) {
      out.push({ do: 'say', who: null, text: book.words.cargo });
      return;
    }
    enter(turn, to);
  },
  result(turn, { result, share }) {
    const { book, state } = turn;
    const { job } = state;
    if (!job) return;
    const to = book.jobs[job.id].stages[job.stage].on?.[result];
    if (!to) return;
    if (share !== undefined) job.share = clamp(share, 0, 1);
    enter(turn, to);
  },
  spill({ state }, { share }) {
    if (state.job) state.job.share = clamp(share, 0, 1);
  },
  drop(turn) {
    const { job } = turn.state;
    if (!job) return;
    const { go, task } = turn.book.jobs[job.id].stages[job.stage];
    finish(turn, go || task ? 'left' : 'no');
  },
  pay(turn, { what }) {
    const { cost, name } = turn.book.fares[what];
    if (!cash(turn, -cost, name)) turn.out.push({ do: 'say', who: null, text: turn.book.words.broke });
  },
  buy(turn, { what }) {
    const { state, out, book } = turn;
    const { cost, name, needs } = book.things[what];
    if (state.things.includes(what) || (needs && !state.things.includes(needs))) return;
    if (!cash(turn, -cost, name)) {
      out.push({ do: 'say', who: null, text: book.words.broke });
      return;
    }
    state.things.push(what);
  },
  order({ book, state }, { what }) {
    if (state.tab) return;
    const { cost, legs } = book.food[what];
    state.legs = clamp(state.legs + legs, 0, 1);
    state.tab = { food: what, cost };
  },
  wrong(turn, { what }) {
    const { book, state } = turn;
    const { name, standing, heat, fine } = book.wrongs[what];
    judge(turn, standing, name);
    warm(turn, heat);
    if (turn.seen) state.marks.push({ what: name, fine });
  },
  right(turn, { what }) {
    const { state, book } = turn;
    const { name, right, mend } = book.wrongs[what];
    const at = state.marks.findIndex((m) => m.what === name);
    if (at >= 0) state.marks.splice(at, 1);
    state.heat = max(0, state.heat - 1);
    judge(turn, mend ?? 0, right ?? name);
  },
  coat(turn) {
    const { state } = turn;
    if (!state.things.includes('jacket')) return;
    state.coat = 1 - state.coat;
    if (state.calm > 0) state.heat = max(0, state.heat - 1);
  },
  caught(turn) {
    const { book, state, out } = turn;
    if (state.stop || state.chore) return;
    const fine = clamp(
      state.marks.reduce((sum, m) => sum + m.fine, 0),
      3,
      MOST_FINE,
    );
    const { job } = state;
    if (job && book.jobs[job.id].stages[job.stage].risky && book.jobs[job.id].ends.caught) finish(turn, 'caught');
    state.after = null;
    state.tab = null;
    state.stop = { fine };
    out.push({ do: 'caught' });
  },
  worked(turn) {
    const { book, state, out } = turn;
    if (!state.chore) return;
    state.chore.left--;
    if (state.chore.left > 0) return;
    state.chore = null;
    state.legs = 1;
    judge({ ...turn, seen: 1 }, book.chores.standing, book.chores.why);
    out.push({ do: 'freed' });
  },
};

/**
 * @param {Book} book
 * @param {State} before
 * @param {GameEvent} event
 * @returns {{ state: State, effects: Effect[] }}
 */
export function reduce(book, before, event) {
  const state = structuredClone(before);
  /** @type {Effect[]} */
  const out = [];
  const turn = { book, state, out, town: 'town' in event ? event.town : '', seen: 'seen' in event ? event.seen : 0 };
  /** @type {(turn: Turn, event: any) => void} */
  const handle = handlers[event.type];
  handle(turn, event);
  return { state, effects: out };
}
