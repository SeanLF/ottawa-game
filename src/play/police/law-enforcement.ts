import type { Board } from "../../base/contracts/board.ts";
import { said } from "../../base/core/chat-messages.ts";
import { input } from "../../base/core/controls.ts";
import { happen, onHappen } from "../../base/core/game-events.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note, see, show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { lights } from "../../interface/hud/beacon-state.ts";
import { life as lives } from "../../life/ageing/index.ts";
import { table as aging, type Ending, sentenced } from "../../life/ageing/rules.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { Order, Person } from "../../life/people/person.ts";
import { courtFor, type Dock, dockOf, ready, sits, stepsOf } from "../../place/buildings/interiors/justice.ts";
import { young } from "../character/current-character.ts";
import { tempo } from "../games/slow-motion.ts";
import type { Part } from "../games/zombies/gun-state.ts";
import { purse } from "../money/index.ts";
import { crouched } from "../player/crouch.ts";
import { rumble } from "../player/haptics.ts";
import { saves } from "../saves/index.ts";
import { kit } from "../shops/owned-items.ts";
import { trained } from "../skills/index.ts";
import {
  BLANK,
  bill,
  charged,
  due,
  type Row,
  recalled,
  type Sheet,
  summed,
  tooMuch,
  wreck,
  wreckOf,
} from "./charges.ts";
import { lineOf, type Moment } from "./dialogue.ts";
import type { Over } from "./drones.ts";
import { fetches } from "./escort-helper.ts";
import { patience } from "./foot-pursuit.ts";
import { ate, harm, healed, health, hearts, nipped, struck, WHOLE } from "./health.ts";
import { custody, keeps } from "./jail-timer.ts";
import { again, comes, gives, insurance, rules } from "./law.ts";
import type { officers } from "./officers.ts";
import { wide } from "./pursuit.ts";
import { raid } from "./raid.ts";
import { answers, type Call, direct, phoned, rung } from "./report.ts";
import { ending, lifts, placeOf, slows } from "./respawn.ts";
import { changed, follows, type Looks, NONE, notices, pace, type Search } from "./search.ts";
import { type Answer, asks, leaves as dark, dims, type End, ended, says, termOf, titled } from "./sentencing.ts";
import type { Siege } from "./siege.ts";
import type { whistle } from "./sounds.ts";
import type { Site } from "./theft-types.ts";
import { ahead, CLEAN, did, eased, fades, pass, reason, tally, waits, witnessed } from "./wanted-level.ts";

const SCRAPES = 0.2;
const HARM = ["killed", "ran", "shot", "child", "mountie"] as const,
  harmed = (sheet: Sheet): boolean => HARM.some((deed) => sheet.has(deed));
const BROKEN = ["sign", "lamp", "signal", "fence", "thing", "mailbox", "window"] as const,
  STATION = { x: 620.4, y: 475.6, face: 3.78 },
  WAKES = 7,
  DOCTOR = 3;
const MAILS = 10,
  LATELY = 60,
  SETTLED = 0.6,
  HEAD_START = 6;
export const wanted = (
  site: Site,
  sound: ReturnType<typeof whistle>,
  caught: () => string,
  fallen: (p: Person) => boolean,
  posts: {
    serves: (p: Person) => boolean;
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
    known = 0,
    top = 0,
    chase: Awaited<ReturnType<typeof officers>> | null = null,
    asked = false,
    blackout: { x: number; y: number; since: number; hall?: string } | null = null;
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
  const home = fetches(site, (p) => posts.serves(p) && !fallen(p) && site.crowd()?.spared(p) !== true);
  const lies = (way: 1 | -1, ...long: [number?]): boolean => {
    const { face } = site.pose();
    return site.throws(Math.cos(face) * way * 1.6, Math.sin(face) * way * 1.6, 0.6, ...long);
  };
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
  const there = (): boolean => Math.hypot(me.x - STATION.x, me.y - STATION.y) < 4;
  for (const one of ["sorry", "jail"] as const)
    input.on(one, () => {
      answer = one;
    });
  for (const { id } of aging.endings)
    input.on(id, () => {
      if (termOf(end)?.dies) saves.ends(id satisfies Ending);
    });
  let served = false;
  const tells = (what: Moment): string =>
    lineOf(
      what === "arrest" && BROKEN.some((deed) => sheet.has(deed)) && Math.random() < 0.6 ? "broke" : what,
      world.get().style,
      sheet.has("memorial") || sheet.has("jet") || (what !== "hurt" && harmed(sheet)),
      Math.random(),
    );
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
      phones = [];
      life = WHOLE;
      chase?.leave();
      if (chose === "jail") custody.until = -1;
      if (served || chose === "jail") {
        if (!there()) {
          site.brings(STATION.x, STATION.y, true);
          blackout = { x: STATION.x, y: STATION.y, since: uni.uT.value };
        }
        site.turn(STATION.face);
      }
      if (chose === "sorry" && steps && !served) {
        site.brings(steps.x, steps.y, true);
        site.turn(steps.face);
        blackout = { x: steps.x, y: steps.y, since: uni.uT.value };
      }
      served = false;
      return;
    }
    const { style } = world.get(),
      out = ending("down", 0, style),
      spot = out.place === "hospital" ? placeOf(style) : null,
      steps2 = out.place === "court" ? stepsOf(courtFor({ leaves: top, style })) : null;
    law = CLEAN;
    phones = [];
    life = WHOLE;
    chase?.leave();
    if (spot) {
      site.brings(spot.at[0], spot.at[1], true);
      site.turn(spot.look);
      blackout = { x: spot.at[0], y: spot.at[1], since: uni.uT.value };
    } else if (steps2) {
      site.brings(steps2.x, steps2.y, true);
      site.turn(steps2.face);
      blackout = { x: steps2.x, y: steps2.y, since: uni.uT.value };
    }
  };
  let phones: Call<keyof typeof gives>[] = [],
    answered = 0;
  let watched = false,
    blown = false,
    smashed = -Infinity,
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
  const drop = (dt: number): void => {
    if (life.left < health.full) life = { ...WHOLE, fed: life.fed };
    chase?.step(dt, 0, true, 0);
    inner.step(dt, 0, null, 0, { may: false, rolls: false });
    if (felled && end?.kind !== "caught") site.rises();
    felled = false;
    if (!board && !law.leaves && !end) return;
    blackout = null;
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
    eases: (by: number): void => {
      law = eased(law, by, uni.uT.value);
    },
    tried: (): boolean => uni.uT.value - tried < LATELY,
    notes: (what: keyof typeof gives): void => {
      if (young()) return;
      sheet = charged(sheet, what);
    },
    harms: (car: object, cost: number, meant: boolean): boolean => {
      if (young()) return false;
      const had = cars.get(car);
      if (!had || cost > had.cost || (meant && !had.meant)) {
        cars.set(car, { cost: Math.max(cost, had?.cost ?? 0), meant: meant || (had?.meant ?? false) });
        if (had) sheet = recalled(sheet, "vehicle");
      }
      return !had;
    },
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
    board: (): Board | null => board,
    did: (what: keyof typeof gives, sure: boolean, ride = ""): void => {
      if (young()) {
        tried = uni.uT.value;
        home.tries(what === "memorial" ? "solemn" : BROKEN.some((one) => one === what) ? "broke" : "any");
        return;
      }
      const { seen, more } = posts.watched(),
        deed = { ...gives[what], leaves: gives[what].leaves + more },
        t = uni.uT.value;
      sheet = charged(sheet, what);
      if (seen || watched || direct(what)) law = did(law, deed, true, t, rules, ride);
      else if (sure || witnessed(grown(), me, rules)) {
        const one = phoned({ what, ride, leaves: deed.leaves, sure }, t, Math.random);
        if (one) phones.push(one);
      }
      if (law.leaves) call();
    },
    drop: (dt: number): void => {
      home.drops();
      drop(dt);
    },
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
        here: boolean;
        siege: Siege | null;
        above: Pick<Over, "seen" | "hits" | "arrows"> & {
          held?: number | null;
          knows?: boolean;
        };
        looks: Looks;
        speed: number;
        riding: boolean;
        carried: boolean;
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
      const t = uni.uT.value;
      if (
        blackout &&
        lifts({
          open: site.open(),
          far: Math.hypot(me.x - blackout.x, me.y - blackout.y),
          loaded: site.loaded(blackout.x, blackout.y, blackout.hall),
          since: blackout.since,
          t,
        })
      )
        blackout = null;
      const before = law.leaves,
        was = end?.kind,
        off = (p: Person): number => Math.hypot(p.x - me.x, p.y - me.y),
        rings = rung(phones, t);
      phones = rings.left;
      for (const { what, ride } of rings.now) law = did(law, gives[what], true, t, rules, ride);
      if (rings.now.length) call();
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
          coming: t >= answered,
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
      const him = { x: me.x, y: me.y, looks };
      law = pass(hidden ? waits(law, dt, pace(search, him, law.leaves, t)) : law, !hidden || t < answered, t, limits);
      answered = answers(answered, known, law.leaves, t);
      if (law.leaves > known) {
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
        blackout = { x: trial.dock.x, y: trial.dock.y, since: t, hall: trial.id };
        words = tells("court");
      }
      if (trial && !trial.stands && end?.kind === "caught" && !end.court) trial = null;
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
        site.brings(STATION.x, STATION.y, true);
        blackout = { x: STATION.x, y: STATION.y, since: t };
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
        tempo.slow(slows.seconds, slows.share);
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
        tempo.slow(slows.seconds, slows.share);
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
        ...(law.leaves > 0 &&
          end?.kind !== "caught" && {
            leaves: {
              now: law.leaves,
              of: rules.most,
              fades: Math.round(fades(law, t, limits) * 20) / 20,
              hidden,
              why: end
                ? ""
                : reason(law, t, rules) ||
                  (door && !near && !hidden ? "They wait at the door" : "") ||
                  (law.leaves && hidden && changed(search, looks) > 0 ? "They look for somebody else" : ""),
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
        dims: dims(end, t) || blackout !== null,
        ...(t < mail.until && !law.leaves && end?.kind !== "caught" && { mail: mail.rows }),
      };
    },
    held: (): boolean => end?.kind === "caught" || home.holds(),
    known: (looks: Looks): number => (law.leaves ? notices(search, looks) : 1),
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
    inner: { is: inner.is, hurt: inner.hurt, down: inner.down },
  };
};
