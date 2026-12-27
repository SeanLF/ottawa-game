import { trained } from "../skills";
import { lights } from "../chrome/lights";
import { me, uni } from "../core/core";
import { happen, onHappen } from "../core/happens.ts";
import type { Order, Person } from "../people/folk";
import type { Board } from "../games/board";
import { patience } from "./chase.ts";
import {
  type Answer,
  asks,
  dims,
  type End,
  ended,
  hint,
  leaves as dark,
  outlook,
  release,
  says,
  termOf,
  titled,
} from "./end.ts";
import { input } from "../core/controls.ts";
import { lineOf, type Moment } from "./lines.ts";
import { note, see, show } from "../chrome/view";
import { ahead, CLEAN, did, eased, fades, pass, reason, tally, waits, witnessed } from "./leaves.ts";
import { wide } from "./pursuit.ts";
import { changed, follows, inside as within, type Looks, NONE, notices, pace, type Search } from "./search.ts";
import { said } from "../chrome/said.ts";
import { again, comes, gives, insurance, rules } from "./law.ts";
import {
  bill,
  BLANK,
  charged,
  due,
  recalled,
  type Row,
  type Sheet,
  summed,
  tooMuch,
  wreck,
  wreckOf,
} from "./charges.ts";
import { jet } from "../planes/jet";
import { custody, keeps } from "./custody.ts";
import type { officers } from "./officers.ts";
import { rumble } from "../player/feel";
import type { Part } from "../games/zombies/gun.ts";
import type { Over } from "./drones.ts";
import { ate, harm, health, healed, hearts, nipped, struck, WHOLE } from "./health.ts";
import type { Site } from ".";
import { crouched } from "../player/crouch.ts";
import type { whistle } from "./whistle.ts";
import { past } from "../core/past";
import { purse } from "../purse";
import { courtFor, type Dock, dockOf, ready, sits, stepsOf } from "../inside/justice.ts";
import { kit } from "../shops/kit.ts";
import { world } from "../core/world";
import { life as lives } from "../life";
import { type Ending, sentenced, table as aging } from "../life/rules.ts";
import { saves } from "../saves";
import { young } from "../you/who";
import { fetches } from "./fetch.ts";
import { raid } from "./raid.ts";
import type { Siege } from "./siege.ts";

/** On Parliament Hill, by the East Block, where the Mounties had their desk. */
/** Before the door of the old Carleton County Gaol on Nicholas Street, with his back to it. It stood there in 1893, and today one can sleep in it for money. */
/** Who did one of these hears no joke about it. */
/** With less of his health than this it was a close thing. */
const SCRAPES = 0.2;
const HARM = ["killed", "ran", "shot", "child", "mountie"] as const,
  harmed = (sheet: Sheet): boolean => HARM.some((deed) => sheet.has(deed));
const BROKEN = ["sign", "lamp", "signal", "fence", "thing", "mailbox", "window"] as const,
  STATION = { x: 620.4, y: 475.6, face: 3.78 },
  WAKES = 7,
  DOCTOR = 3;
const /** How long the receipt lies there when he got away. */ MAILS = 10,
  /** So long somebody still comes for a child on the water. */ LATELY = 60,
  FRESH = 7,
  FAR = 140,
  SETTLED = 0.6,
  /** Seconds after the first leaf in which nobody can take hold of him. */ HEAD_START = 6;
/** The maple leaves he has, and the Mounties who come for them. They are loaded with the first leaf. */
export const wanted = (
  site: Site,
  sound: ReturnType<typeof whistle>,
  caught: () => string,
  fallen: (p: Person) => boolean,
  posts: {
    serves: (p: Person) => boolean /** In uniform, on duty or not. */;
    wears: (p: Person) => boolean;
    watched: () => { seen: boolean; more: number };
  },
) => {
  let search: Search = NONE,
    sheet: Sheet = BLANK,
    owes: ReturnType<typeof bill> = [],
    law = CLEAN,
    touched: ReadonlyMap<Person, number> = new Map(),
    passed: ReadonlyMap<Person, number> = new Map(),
    board: Board | null = null,
    end: End = null,
    life = WHOLE,
    hurts = 0,
    began = -Infinity,
    rose = -99,
    known = 0,
    top = 0,
    chase: Awaited<ReturnType<typeof officers>> | null = null,
    asked = false;
  /** The vehicles on this bill, and what of their harm an earlier bill had already. */
  const cars = new Map<object, { cost: number; meant: boolean }>(),
    billed = new WeakMap<object, number>();
  const prices = (): typeof gives & Record<"vehicle", { sum?: number; pays?: number }> =>
    cars.size
      ? {
          ...gives,
          vehicle: {
            ...gives.vehicle,
            ...summed(
              [...cars].map(([car, { cost, meant }]) => ({ cost: Math.max(0, cost - (billed.get(car) ?? 0)), meant })),
            ),
          },
        }
      : gives;
  const blank = (): void => {
    for (const [car, { cost }] of cars) billed.set(car, cost);
    cars.clear();
    sheet = BLANK;
  };
  const grown = (): Person[] => {
    const crowd = site.crowd();
    return crowd ? crowd.people.filter((p) => !crowd.child(p)) : [];
  };
  const call = (): void => {
    const crowd = site.crowd();
    if (asked || !crowd) return;
    asked = true;
    import("./officers.ts")
      .then((m) => m.officers({ ...site, fallen, serves: posts.serves, crowd: () => crowd }, rules, comes, sound))
      .then((now) => {
        chase = now;
      })
      .catch((e) => {
        asked = false;
        console.warn("no officers", String(e));
      });
  };
  const inner = raid(site, rules, sound);
  /** For a child there is no bill, no arrest and no blow, only the way home. */
  const home = fetches(site, (p) => posts.serves(p) && !fallen(p) && site.crowd()?.spared(p) !== true);
  /** Down he goes, forwards under a Mountie's hand or backwards from a blow, and stays there until he is brought away. */
  const lies = (way: 1 | -1, ...long: [number?]): boolean => {
    const { face } = site.pose();
    return site.throws(Math.cos(face) * way * 1.6, Math.sin(face) * way * 1.6, 0.6, ...long);
  };
  /** The court that hears him, built while he still lies in the street. */
  let trial: { id: string; dock: Dock; open: boolean; stands: boolean } | null = null;
  const summons = (): void => {
    const { style } = world.get(),
      id = courtFor({ leaves: top, style }),
      dock = dockOf(id);
    if (!dock || !sits(id, style)) return;
    const one: NonNullable<typeof trial> = (trial = { id, dock, open: false, stands: false });
    ready(id)
      .then(() => {
        one.open = true;
      })
      .catch((e: unknown) => {
        if (trial === one) trial = null;
        console.warn("no court", String(e));
      });
  };
  let tried = -Infinity;
  let answer: Answer | null = null,
    words = "",
    led = false,
    felled = false;
  /** While it is dark he is brought to the station, so in the morning he only opens his eyes. */
  const there = (): boolean => Math.hypot(me.x - STATION.x, me.y - STATION.y) < 4;
  for (const one of ["sorry", "jail"] as const)
    input.on(one, () => {
      answer = one;
    });
  for (const { id } of aging.endings)
    input.on(id, () => {
      if (termOf(end)?.dies) saves.ends(id satisfies Ending);
    });
  /** He was inside for years, and comes out of the old jail whatever he said. */
  let served = false;
  const tells = (what: Moment): string =>
    lineOf(
      what === "arrest" && BROKEN.some((deed) => sheet.has(deed)) && Math.random() < 0.6 ? "broke" : what,
      world.get().style,
      sheet.has("memorial") || sheet.has("jet") || (what !== "hurt" && harmed(sheet)),
      Math.random(),
    );
  /** He goes where his answer brings him: on from here, out of the station in the morning, or away from the doctor. */
  const freed = (chose: Answer): void => {
    const steps = trial?.stands ? stepsOf(trial.id) : null;
    trial = null;
    site.docks(null);
    site.rises();
    const { now, hour } = world.get();
    if (!now && (served || chose !== "sorry"))
      world.set({ hour: served || chose === "jail" ? WAKES : (hour + DOCTOR) % 24 });
    blank();
    owes = [];
    if (chose !== "up") {
      law = CLEAN;
      life = WHOLE;
      chase?.leave();
      if (chose === "jail") custody.until = -1;
      if (served || chose === "jail") {
        if (!there()) site.brings(STATION.x, STATION.y);
        site.turn(STATION.face);
      }
      if (chose === "sorry" && steps && !served) {
        site.brings(steps.x, steps.y);
        site.turn(steps.face);
      }
      served = false;
      return;
    }
    const to = release(grown(), me, FAR, (p) => outlook(p, site.free));
    law = CLEAN;
    life = WHOLE;
    chase?.leave();
    if (!to) return;
    if (me.indoors !== null && me.indoors !== undefined) site.brings(to.x, to.y);
    else Object.assign(me, { x: to.x, y: to.y, lift: 0 });
    site.turn(to.face);
  };
  let watched = false,
    /** His plane blew up: nobody jokes about that. */ blown = false,
    /** Since when he lies beside his wreck, and whether he does yet. */ smashed = -Infinity,
    thrown = false,
    shield = 1,
    mail: { rows: Row[]; until: number } = { rows: [], until: 0 };
  const hit = (blow: number): void => {
    if (young() || !world.get().crime) return;
    const less = (shield * kit.armour()) / trained("toughness", "tough");
    if (end?.kind === "caught" || blow * less < 3) return;
    life = struck(life, blow * less, uni.uT.value);
    hurts += 1;
    if (life.left <= health.full / health.parts) {
      const one = kit.mends();
      if (one) {
        life = {
          ...life,
          left: Math.min(health.full, life.left + ((one.gives.mends ?? 0) * health.full) / health.parts),
        };
        note({ symbol: one.symbol, says: `You opened your ${one.says.toLowerCase()}` });
      }
    }
    sound.hurt();
    rumble("hit", 0.7, 0.5, 170);
  };
  const keepsMeal = (): void => {
    const fed = Math.round(life.fed);
    if (see("fed") !== fed) show("fed", fed);
  };
  onHappen(({ what, kind, much }) => {
    if (what === "ate") {
      life = ate(life, much);
      keepsMeal();
    }
    if (young() || !world.get().crime) return;
    if (what === "blown" && end?.kind !== "caught") {
      life = struck(life, health.full, uni.uT.value);
      blown = true;
      hurts += 1;
    }
    if (what === "singed") hit(much);
    if (what === "pecked" && end?.kind !== "caught") {
      life = nipped(life, much, uni.uT.value);
      sound.hurt();
      rumble("jump", 0.4, 0.3, 120);
    }
    if (what === "hurt" && (kind === "landing" || kind === "crash" || kind === "struck")) {
      const had = life.left;
      hit(harm(kind, much));
      if (kind === "crash" && had && !life.left) {
        smashed = uni.uT.value;
        thrown = false;
      } else if (kind === "crash" && much > health.smash.from) lies(-1);
    }
  });
  /** A game has begun or he does not want them: they go their way, and nothing is left of it. */
  const drop = (dt: number): void => {
    if (life.left < health.full) life = { ...WHOLE, fed: life.fed };
    chase?.step(dt, 0, true, 0);
    inner.step(dt, 0, null, 0, { may: false, rolls: false });
    if (felled && end?.kind !== "caught") site.rises();
    felled = false;
    if (!board && !law.leaves && !end) return;
    law = CLEAN;
    if (end?.kind === "caught") site.rises();
    if (trial?.stands) site.docks(null);
    trial = null;
    input.layer("verdict", false);
    input.layer("died", false);
    end = null;
    known = top = 0;
    lights.ring = null;
    board = null;
  };
  return {
    leaves: (): number => law.leaves,
    /** They give up on part of it. */
    eases: (by: number): void => {
      law = eased(law, by, uni.uT.value);
    },
    /** A child did something lately that a grown person would answer for. */
    tried: (): boolean => uni.uT.value - tried < LATELY,
    /** It goes on the bill and brings no new leaf. */
    notes: (what: keyof typeof gives): void => {
      if (young()) return;
      sheet = charged(sheet, what);
    },
    /** What a vehicle has suffered by him until now. True when it was not on this bill yet. */
    harms: (car: object, cost: number, meant: boolean): boolean => {
      if (young()) return false;
      const had = cars.get(car);
      if (!had || cost > had.cost || (meant && !had.meant)) {
        cars.set(car, { cost: Math.max(cost, had?.cost ?? 0), meant: meant || (had?.meant ?? false) });
        if (had) sheet = recalled(sheet, "vehicle");
      }
      return !had;
    },
    /** An officer stops him: he gets the bill on the spot, and nobody comes after him. While they are after him it goes on that bill, and this is null. */
    stops: (what: keyof typeof gives): number | null => {
      if (young()) {
        home.tries("any");
        return null;
      }
      if (law.leaves || end) {
        sheet = charged(sheet, what);
        return null;
      }
      const one = charged(BLANK, what),
        sum = due(one, gives, again, past());
      mail = { rows: bill(one, gives, again, insurance, { old: past() }), until: uni.uT.value + MAILS };
      purse.fined(sum);
      return sum;
    },
    /** What stands on the screen about it. */
    board: (): Board | null => board,
    did: (what: keyof typeof gives, sure: boolean, ride = ""): void => {
      if (young()) {
        tried = uni.uT.value;
        home.tries(what === "memorial" ? "solemn" : BROKEN.some((one) => one === what) ? "broke" : "any");
        return;
      }
      const { seen, more } = posts.watched();
      sheet = charged(sheet, what);
      law = did(
        law,
        { ...gives[what], leaves: gives[what].leaves + more },
        sure || seen || witnessed(grown(), me, rules),
        uni.uT.value,
        rules,
        ride,
      );
      if (law.leaves) call();
    },
    drop: (dt: number): void => {
      home.drops();
      drop(dt);
    },
    /** He tried to drive off with something, and is a child. */
    small: (): void => {
      home.tries("motor");
    },
    step: (
      dt: number,
      {
        here,
        speed,
        riding,
        carried,
        inside,
        robbed,
        above,
        looks,
        siege,
      }: {
        here: boolean /** The house he shot in, while he is in it. */;
        siege: Siege | null /** What the police in the air see and hit. */;
        above: Pick<Over, "seen" | "hits" | "arrows"> & {
          /** Since when their cars have him shut in. */ held?: number | null /** They saw which way he turned. */;
          knows?: boolean;
        } /** What they can tell about him from afar. */;
        looks: Looks;
        speed: number;
        riding: boolean /** On a seat or aboard of something. */;
        carried: boolean /** In a car: most of a shot stays in the door. */;
        inside: boolean;
        robbed: readonly Person[];
      },
    ): void => {
      if (young()) {
        drop(dt);
        board = home.step(dt);
        return;
      }
      home.drops();
      const t = uni.uT.value,
        before = law.leaves,
        was = end?.kind,
        off = (p: Person): number => Math.hypot(p.x - me.x, p.y - me.y);
      if (before || end) {
        const close =
          before && speed > rules.brisk ? grown().filter((p) => off(p) < rules.passes && !robbed.includes(p)) : [];
        const bumps = tally(
            touched,
            close.filter((p) => off(p) < rules.touch),
            t,
            { many: rules.bumps, within: rules.within },
          ),
          passes = tally(passed, riding && speed > rules.swift ? close : [], t, {
            many: rules.crowd,
            within: rules.within,
          });
        touched = bumps.now;
        passed = passes.now;
        if (bumps.full) law = did(law, gives.bump, true, t, rules);
        if (passes.full) law = did(law, gives.crowd, true, t, rules);
      }
      const many = end?.kind === "caught" && end.hurt ? 0 : law.leaves,
        him0 = {
          may: known > 0 && t >= began + HEAD_START && end?.kind !== "caught",
          rolls: riding || carried,
          also: above.seen,
          lost: t - search.since,
          noticed: crouched().seen * notices(search, looks),
        },
        door = inner.door(many ? siege : null);
      const street = chase?.step(dt, many, here, speed, { ...him0, door }) ?? {
          seen: false,
          held: null,
          floored: false,
          arrows: [],
          hits: [],
        },
        room = inner.step(dt, many, many ? siege : null, speed, him0),
        near = street.seen || room.seen,
        hand = street.held ?? room.held,
        floored = street.floored || room.floored,
        beside = [...street.arrows, ...room.arrows],
        shots = [...street.hits, ...room.hits],
        seen = near || above.seen,
        arrows = [...beside, ...above.arrows],
        hits = [...shots, ...above.hits],
        held = hand ?? above.held ?? null;
      watched = near;
      if (end?.kind !== "caught") inner.speaks(door, siege, sheet.has("memorial") || harmed(sheet));
      life = healed(life, t, dt * trained("toughness", "heals"));
      keepsMeal();
      shield = inside ? health.shield : 1;
      for (const part of hits) {
        hit(health.him[part]);
        if (riding) happen("hurt", "shot");
      }
      if (!law.leaves && !end && life.left >= health.full && t > mail.until) {
        known = hurts = 0;
        board = null;
        return;
      }
      const hidden = !seen && !robbed.some((p) => off(p) < rules.far);
      const limits = { ...rules, falls: rules.falls / trained("hiding", "quiet") };
      search = follows(
        search,
        { x: me.x, y: me.y, looks },
        { seen: !hidden || law.since > search.since, knows: above.knows === true, t },
      );
      const him = { x: me.x, y: me.y, looks },
        circled = within(search, him, law.leaves, t);
      law = pass(hidden ? waits(law, dt, pace(search, him, law.leaves, t)) : law, !hidden, t, limits);
      if (law.leaves > known) {
        rose = t;
        if (!known) {
          began = t;
          saves.marks();
        }
        if (!sheet.has("memorial")) happen("wanted", undefined, law.leaves);
      }
      if (law.leaves) top = Math.max(top, law.leaves);
      known = law.leaves;
      end = ended(end, {
        t,
        held: held === null || t < began + HEAD_START ? null : Math.max(held, began + HEAD_START),
        grips: patience(speed, rules, riding),
        fell: before > 0 && law.leaves === 0,
        answer,
        court: !trial ? "none" : trial.stands ? "there" : "due",
      });
      if (trial?.open && !trial.stands && dark(end, t)) {
        trial.stands = true;
        site.rises();
        site.docks(trial.dock);
        words = tells("court");
      }
      if (trial && !trial.stands && end?.kind === "caught" && !end.court) trial = null;
      /** Whoever held him is gone before it was an arrest: he may get up. */
      if (felled && !floored && end?.kind !== "caught") site.rises();
      felled = floored;
      const goes = end?.kind === "free" ? end.chose : null;
      answer = null;
      if (end?.kind !== "caught" || !end.chose) led = false;
      else if ((end.chose === "jail" || termOf(end)) && !led && dims(end, t - 0.35)) {
        led = true;
        const term = termOf(end);
        served = term !== null;
        if (end.chose !== "up") lives.passes(term ?? { years: 0, dies: false });
        site.brings(STATION.x, STATION.y);
      }
      if (end?.kind === "caught" && end.chose && end.at === t) {
        words = tells(
          end.chose !== "up"
            ? end.chose
            : !sheet.has("memorial") && harmed(sheet)
              ? "hurt"
              : wreck(sheet)
                ? "plane"
                : "up",
        );
        const term = termOf(end),
          { age, arrests, inside: behind } = lives.get();
        if (term)
          words = term.dies
            ? arrests
              ? `Arrested ${arrests + 1} times. ${behind + term.years} years in jail.`
              : `${behind + term.years} years in jail.`
            : `You went in at ${age} and came out at ${age + term.years}.`;
        if (!end.hurt) {
          owes = bill(sheet, prices(), again, insurance, { regrets: end.chose === "sorry", old: past() });
          if (!sheet.has("memorial")) said.add("Arrested", owes.map((r) => `${r.says} ${r.value}`.trim()).join(", "));
        }
      }
      const fresh = !life.left && t - smashed < health.smash.watches;
      if (!life.left && !thrown && t - smashed < health.smash.watches + 1) thrown = lies(-1, Infinity);
      if (!life.left && !fresh && end?.kind !== "caught" && was !== "caught") {
        end = { kind: "caught", since: t, ride: "", hurt: true };
        words = blown ? "" : tells("down");
        caught();
        if (!thrown) lies(-1, Infinity);
        thrown = false;
        owes = [];
        if (!blown) happen("down");
        else if (!sheet.has("memorial")) {
          if (!wreck(sheet)) sheet = charged(sheet, wreckOf(jet.blasts.at(-1)?.kind));
          owes = bill(sheet, prices(), again, insurance, { old: past() }).filter((r) => !r.aside);
          purse.fined(due(sheet, prices(), again, past()));
        }
        blown = false;
      }
      if (end?.kind === "lost" && was !== "lost") {
        if (!sheet.has("memorial")) {
          if (!tooMuch(sheet)) {
            happen("lost", undefined, top);
            if (life.left < health.full * SCRAPES) happen("close", "health");
          }
          mail = {
            rows: bill(sheet, prices(), again, insurance, { old: past(), sent: past() ? 1 : 5 }).filter(
              (r) => !r.aside,
            ),
            until: t + MAILS,
          };
        }
        blank();
      }
      if (end?.kind === "caught" && !end.hurt && was !== "caught") {
        if (!sheet.has("memorial") && !sheet.has("jet")) happen("caught", undefined, top);
        if (!sheet.has("memorial")) summons();
        end = {
          kind: "caught",
          since: t,
          ride: caught(),
          terms: sentenced(sheet, lives.get()),
          ...(trial && { court: "comes" as const }),
        };
        words = [tells("arrest"), end.ride && `The ${end.ride} goes back.`].filter(Boolean).join(" ");
        owes = bill(sheet, prices(), again, insurance, { old: past() });
        const sum = Math.max(1, due(sheet, prices(), again, past()));
        if (sheet.has("memorial")) purse.fined(sum);
        else happen("fined", undefined, sum);
        keeps(top, t);
        lies(1, Infinity);
      }
      if (!law.leaves) top = 0;
      if (goes && was === "caught") freed(goes);
      const open = see("sheet") === "none" && see("map") !== "large",
        buttons =
          open && !(end?.kind === "caught" && (end.chose === "jail" || termOf(end)) && !there()) ? asks(end, t) : [];
      const gone = termOf(end)?.dies === true;
      input.layer("verdict", buttons.length > 0 && !gone);
      input.layer("died", buttons.length > 0 && gone);
      lights.ring =
        hidden && law.leaves && end?.kind !== "caught" && t - search.since > SETTLED
          ? { x: search.x, y: search.y, wide: wide(search.since, law.leaves, t), much: ahead(law, t, limits) }
          : null;
      const last = [...sheet.keys()].at(-1);
      board = {
        ...(last &&
          !end &&
          !sheet.has("memorial") && { bill: { sum: due(sheet, prices(), again, past()), last: gives[last].charge } }),
        ...((law.leaves || end) && {
          leaves: {
            now: law.leaves,
            of: rules.most,
            fades: Math.round(fades(law, t, limits) * 20) / 20,
            why: end
              ? ""
              : reason(law, t, rules) ||
                (door && !near && !hidden ? "They wait at the door" : "") ||
                hint({
                  leaves: law.leaves,
                  inside: circled,
                  changed: changed(search, looks) > 0,
                  hidden: hidden && t - law.since > rules.tells,
                  fresh: t - rose < FRESH,
                }),
          },
        }),
        arrows: arrows.map((a) => Math.round(a * 20) / 20),
        counts: [],
        sight: "off",
        hits: 0,
        hurts,
        ...(hearts(life) && { hearts: hearts(life) ?? undefined }),
        ...(termOf(end)?.dies && led && { late: true }),
        drained: end?.kind === "caught" && end.court !== "hears",
        court: end?.kind === "caught" && end.court === "hears",
        line: says(end),
        title: titled(end, world.get().style),
        ...(end?.kind === "free" && end.years && { words }),
        ...(end?.kind === "caught" && {
          words,
          asks: buttons,
          ...((!end.hurt || owes.length > 0) && end.chose !== "jail" && !termOf(end) && { owes }),
        }),
        again: false,
        dims: dims(end, t),
        ...(t < mail.until && !law.leaves && end?.kind !== "caught" && { mail: mail.rows }),
      };
    },
    held: (): boolean => end?.kind === "caught" || home.holds(),
    /** The share of the distance from which they still know him. */
    known: (looks: Looks): number => (law.leaves ? notices(search, looks) : 1),
    /** Whether an officer on foot or on a horse has him in view. */
    sees: (): boolean => watched,
    order: (p: Person): Order | null => home.order(p) ?? chase?.order(p) ?? null,
    riders: (): Person[] => chase?.riders() ?? [],
    unhorse: (p: Person, to: { x: number; y: number }): void => chase?.unhorse(p, to),
    down: (p: Person): void => chase?.down(p),
    bolts: (p: Person, way: number): void => chase?.bolts(p, way),
    hurt: (p: Person, part: Part, much?: number): boolean => chase?.hurt(p, part, much) ?? true,
    placed: (): void => chase?.placed(),
    is: (p: Person): boolean => posts.wears(p) || (chase?.is(p) ?? posts.serves(p)),
    horse: (): number | null => chase?.horse ?? null,
    /** Those of them who came into a house after him. They belong to its crowd and not to the one of the street. */
    inner: { is: inner.is, hurt: inner.hurt, down: inner.down },
  };
};
