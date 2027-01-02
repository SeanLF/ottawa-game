import { carried } from "../../base/controls/toggle-or-hold.ts";
import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note, see, show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { peaceful } from "../../interface/command-wheel/index.ts";
import { armOf } from "../../interface/command-wheel/slots.ts";
import { aftermath } from "../../life/people/aftermath.ts";
import { again, rests as sitting } from "../../life/people/brush-off-animations.ts";
import type { Folk, Order, Person } from "../../life/people/crowd.ts";
import { LESSONS, pretends } from "../../life/people/pretend.ts";
import type { Loose } from "../../life/people/runaway-horses.ts";
import { tumbling } from "../../life/physics/city-physics-bridge.ts";
import { alarm } from "../../life/traffic/alarm.ts";
import type { Ride } from "../../life/traffic/traffic.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { chosen, tiny, young } from "../character/current-character.ts";
import { long as lasts } from "../emotes/reply-rules.ts";
import { register } from "../games/game-table.ts";
import { poseTargets, type Target } from "../games/shared/pose-targets.ts";
import { liftSitter } from "../games/shared/seated-targets.ts";
import type { Blow, Body, Part } from "../games/zombies/gun-state.ts";
import { headOf } from "../games/zombies/headshot-effects.ts";
import { long } from "../games/zombies/infection-state.ts";
import { marks } from "../games/zombies/laser-dots.ts";
import { noise } from "../games/zombies/melee-sounds.ts";
import type { Town } from "../games/zombies/shooter.ts";
import { grazed, mayHit, through } from "../games/zombies/shot-bystanders.ts";
import type { Rack } from "../games/zombies/weapon-rack.ts";
import { type ArmId, isArm, isBlade } from "../melee/blades.ts";
import { barOn } from "../player/arms.ts";
import { sneezes } from "../player/powers.ts";
import type { Site } from "./index.ts";
import { type Guard, indoors } from "./indoor-shooting.ts";
import { waits } from "./jail-timer.ts";
import { fair } from "./officer-costume.ts";
import { atPeace, noJoke, peaceAt, refusal } from "./protected-places.ts";
import { CHILD, scold } from "./scold.ts";
import { type Fright, PEACE, plight } from "./shots.ts";
import type { Siege } from "./siege.ts";
import { byGrave } from "./war-memorial.ts";

const REFUSES = 4000,
  SMALL = 0.82,
  REACHES = 2.2,
  SCREAMS = 3,
  PANICS = 45,
  STARTLES = 30,
  FLEES_FIRE = 170,
  DUCKS = 11,
  FLEES = 3.1,
  LOWERS = 1.5,
  SADDLE = 0.95,
  THROWS = 1.9,
  SLOWS = 5,
  LIES = 0.9,
  STILL = 1.6,
  SPREADS = 7,
  RED: [number, number, number] = [0.1, 0.002, 0.002],
  ALONG = [-0.6, 0.1, 0.8],
  { kinds } = register.zombies;
export const armed = (
  crowd: Folk,
  view: Site["view"],
  law: {
    inner: Guard;
    is: (p: Person) => boolean;
    riders: () => Person[];
    down: (p: Person) => void;
    bolts: (p: Person, way: number) => void;
    hurt: (p: Person, part: Part, much?: number) => boolean;
    drawn: () => Loose[];
    frees: (horse: object, way: number) => boolean;
    flyers: () => (Body & { flyer: number })[];
    grounds: (flyer: number, way: { x: number; y: number }, push: number) => void;
    cyclists: () => Ride[];
    unseats: (ride: Ride, way: { x: number; y: number }) => Person | null;
  },
  did: (what: "bang" | "shot" | "splat" | "blow" | "mountie" | "memorial" | "child" | "indoors") => void,
  free: Site["free"],
  town: Town,
) => {
  const sounds = noise(),
    hit = new Map<Person, number>(),
    ducked = new Map<Person, number>(),
    wet = new Map<Person, number>(),
    plays = new Map<Person, number>();
  const inner = view
    ? indoors(
        view,
        sounds,
        () => (room && me.indoors !== null && me.indoors !== undefined ? room.walk.story(me.indoors).floor : 0),
        law.inner,
        did,
      )
    : null;
  let last: ArmId | "empty" = "empty",
    room: Inside | null = null;
  const hushed = (): boolean =>
    mine() === "fingergun"
      ? noJoke(me) || (room !== null && !inner)
      : room !== null
        ? young() || !inner || inner.quiet(room)
        : atPeace(me);
  const refuses = (): void => {
    hand(false);
    lowers = -9;
    note(
      {
        symbol: "",
        says: refusal(
          mine() === "fingergun" && noJoke(me) ? "joke" : room && !noJoke(me) ? "inside" : (peaceAt(me) ?? "inside"),
        ),
      },
      REFUSES,
    );
  };
  const flung = new Map<Person, { vx: number; vy: number; up: number; since: number }>(),
    highOf = (p: Person): number => {
      const f = flung.get(p),
        t = f ? uni.uT.value - f.since : 0;
      return f ? Math.max(0, f.up * t - 4.9 * t * t) : 0;
    };
  const out = (): boolean => {
      const id = see("hand");
      if (isArm(id)) last = id;
      return isArm(id);
    },
    mine = (): ArmId | "empty" => armOf(out() ? last : see("hand"), world.get().style, "none", chosen().age),
    hand = (on: boolean): void => (on !== out() ? show("hand", on ? mine() : "empty") : undefined);
  let taught: boolean | null = null,
    came = false,
    lowers = -9,
    asked = false,
    rests = false,
    bang: Fright["bang"] = null,
    gun: Rack<Target> | null = null;
  alarm.on(({ kind, x, y, t: at }) => {
    if (kind === "blast") bang = { x, y, t: at, far: FLEES_FIRE };
    if (kind === "glass" && gun)
      for (const p of crowd.people)
        if (Math.hypot(p.x - x, p.y - y) < DUCKS && !hit.has(p) && !law.is(p))
          ducked.set(p, at + ((p.own * 0.618) % 1) * 0.3);
  });
  const heard = (p: Person): { left: number; far: number } => ({
    left: Math.sin(Math.atan2(p.y - me.y, p.x - me.x) - me.look),
    far: Math.hypot(p.x - me.x, p.y - me.y),
  });
  const playing = (p: Person): ReturnType<typeof pretends> => {
    const since = plays.get(p),
      now =
        since === undefined
          ? null
          : pretends(
              { own: p.own, child: crowd.child(p), old: crowd.parts.get(p)?.does.as === "old", officer: law.is(p) },
              since,
              uni.uT.value,
              { struck: long("struck"), wake: long("wake"), refuses: lasts("refuses") },
            );
    if (!now) plays.delete(p);
    return now;
  };
  let learnt = false;
  const learns = (): void => {
    if (learnt) return;
    learnt = true;
    for (const l of LESSONS)
      crowd.learn(l).catch((e: unknown) => {
        learnt = false;
        console.warn("nobody plays along", String(e));
      });
  };
  const horses = (): Target[] =>
    [...law.riders(), ...crowd.herd, ...law.drawn()].flatMap((b) =>
      ALONG.map((d) => ({
        x: b.x + Math.cos(b.face) * d,
        y: b.y + Math.sin(b.face) * d,
        z: b.z + 0.3,
        face: b.face,
        size: 1,
        wide: 1.35,
        lean: 0,
        p: b as Person,
        horse: b,
      })),
    );
  const others = (): Target[] => {
    const high = new Set(law.riders());
    const mid = town.ground(me.x, me.y) + me.lift,
      reaches = isBlade(mine()) ? REACHES : Infinity;
    return [
      ...horses(),
      ...law
        .flyers()
        .filter((f) => Math.abs(f.z - mid) < reaches)
        .map((f) => ({ ...f, p: f as unknown as Person })),
      ...poseTargets(town.street(), uni.uT.value),
      ...crowd.people
        .filter(
          (p) =>
            !hit.has(p) &&
            (mine() === "fingergun"
              ? !noJoke(p) &&
                !playing(p) &&
                !crowd.spared(p) &&
                !crowd.parts.get(p)?.lead &&
                crowd.parts.get(p)?.shown !== "pram"
              : !atPeace(p) &&
                mayHit((crowd.child(p) ? kinds?.children : kinds?.adults) ?? { shot: "spared" }, "calm", {
                  safe: crowd.spared(p),
                  pram: crowd.parts.get(p)?.shown === "pram",
                })),
        )
        .map((p) => ({
          x: p.x,
          y: p.y,
          z: p.z + (high.has(p) ? SADDLE : 0),
          face: p.face,
          size: p.size * (crowd.child(p) ? SMALL : 1),
          p,
        })),
    ].filter(({ p }) => mine() === "fingergun" || fair(p));
  };
  let pools: ReturnType<typeof marks> | null = null;
  const wounds: { p: Person; at: number }[] = [];
  const bleed = (t: number): void => {
    while (wounds.length && wounds[0].at < t) {
      const { p } = wounds.shift()!;
      if (tumbling.falls(p)) {
        wounds.push({ p, at: t + STILL });
        continue;
      }
      if (view)
        (pools ??= marks(view.scene)).put(
          [p.x - Math.cos(p.face) * LIES, p.y - Math.sin(p.face) * LIES, p.z],
          [0, 0, 1],
          0.9 + Math.random() * 0.5,
          RED,
          null,
          SPREADS,
        );
    }
    pools?.spread(t);
  };
  const falls = (p: Person, far: number, bleeds = true): void => {
    const t = uni.uT.value;
    if (bleeds && !crowd.child(p)) wounds.push({ p, at: t + STILL });
    hit.set(p, t);
    if (far) bang = { x: me.x, y: me.y, t, far };
    sounds.cry(heard(p), crowd.nameOf(p).startsWith("Female"));
    crowd.people
      .filter((q) => !hit.has(q) && !crowd.child(q) && !law.is(q))
      .map(heard)
      .filter((q) => q.far < far)
      .sort((a, b) => a.far - b.far)
      .slice(0, SCREAMS)
      .forEach((way, k) => sounds.scream(way, 0.35 + k * 0.4));
    if (law.is(p)) law.down(p);
  };
  const strike = ({ p, horse, ride, flyer, seat }: Target, part: Part, blow: Blow): void => {
    const { way, push, by, soft } = blow;
    if (seat) {
      const born = liftSitter(crowd, seat, uni.uT.value);
      if (born) strike(born, part, blow);
      return;
    }
    if (soft === "air") {
      if (!horse && !ride && flyer === undefined) {
        plays.set(p, uni.uT.value);
        learns();
      }
      return;
    }
    if (flyer !== undefined) {
      if (!soft) {
        law.grounds(flyer, way, push);
        happen(by ? "swung" : "hit", by ?? "thing");
      }
      return;
    }
    if (ride) {
      const who = soft ? null : law.unseats(ride, way);
      if (who) strike({ x: who.x, y: who.y, z: who.z, face: who.face, size: who.size, p: who }, part, blow);
      return;
    }
    if (soft && !horse) {
      wet.set(p, again(wet.get(p), p.own, uni.uT.value));
      did(soft === "paint" ? "splat" : "blow");
      return;
    }
    if (horse) {
      const away = Math.atan2(way.y, way.x),
        loose = crowd.herd.find((b) => b === horse);
      if (loose) loose.bolts = { since: uni.uT.value, way: away };
      else if (!law.frees(horse, away) && law.riders().includes(p)) {
        law.bolts(p, away);
        did(soft === "paint" ? "splat" : "mountie");
      }
      if (!byGrave(me)) happen(by ? "swung" : "hit", "horse");
      return;
    }
    const mountie = law.is(p),
      head = headOf(
        part,
        blow,
        byGrave(me) || crowd.child(p) || crowd.quiet(p) ? null : mountie ? "officer" : "person",
      ),
      flat = Math.hypot(way.x, way.y) || 1,
      hard = Math.min(3, push) * THROWS;
    if (head) happen("head", head);
    if (push > 1)
      flung.set(p, {
        vx: (way.x / flat) * hard,
        vy: (way.y / flat) * hard,
        up: push > 2.5 ? 1.6 : 0,
        since: uni.uT.value,
      });
    if (mountie && !law.hurt(p, part, push)) {
      sounds.cry(heard(p), crowd.nameOf(p).startsWith("Female"));
      did(by ? "blow" : "bang");
      return;
    }
    falls(p, Math.min(PANICS, aftermath.attacked(p, by)));
    did(mountie ? "mountie" : by ? "blow" : "shot");
    if (!byGrave(me) && !crowd.quiet(p)) happen(by ? "swung" : "hit", mountie ? "officer" : (by ?? "person"));
  };
  const load = async (): Promise<void> => {
    if (asked || !view) return;
    asked = true;
    const [{ rack }] = await Promise.all([
        import("../games/zombies/weapon-rack.ts"),
        crowd.learn("undead-4"),
        crowd.learn("showered-1"),
      ]),
      made = rack<Target>({
        view,
        sounds,
        hit: strike,
        others,
        town,
        bleeds: ({ p, horse, ride, flyer }) => !horse && flyer === undefined && (ride !== undefined || !crowd.child(p)),
        past: (from, way, reach, soft) => {
          if (
            !soft &&
            !byGrave(me) &&
            crowd.people.some((p) => crowd.child(p) && through(from, way, p, CHILD, reach + 2)) &&
            scold(crowd, uni.uT.value)
          )
            did("child");
          for (const p of crowd.people) if (!hit.has(p) && grazed(from, way, p, reach + 2)) ducked.set(p, uni.uT.value);
        },
      });
    if (rests) {
      made.stow();
      asked = false;
    } else gun = made;
  };
  const fetch = (): void => {
    load().catch((e: unknown) => {
      asked = false;
      console.warn("no pistol", String(e));
    });
  };
  input.on("draw", () => {
    if (tiny()) {
      sneezes();
      return true;
    }
    if (hushed() && !rests) {
      refuses();
      return true;
    }
    if (rests || (!out() && (waits(uni.uT.value) || !peaceful(mine())))) return false;
    hand(!out());
    lowers = -9;
    return true;
  });
  return {
    state: () => (room ? inner?.state() : gun?.state()) ?? null,
    known: (): boolean => inner?.knows() ?? false,
    siege: (): Siege | null => inner?.siege() ?? null,
    step: (
      dt: number,
      on: boolean,
      {
        house,
        may,
        stands,
      }: {
        house: Inside | null;
        may: boolean;
        stands: boolean;
      } = { house: null, may: false, stands: true },
    ): void => {
      room = house;
      const t = uni.uT.value,
        quiet = hushed(),
        within = may && !quiet,
        ready = (on || within) && !quiet && peaceful(mine()) && barOn(world.get().ride, mine()) === null;
      if (quiet && !rests && out()) refuses();
      bleed(t);
      const sinks = input.hold("sink") > 0.3;
      came = carried(came, sinks, !stands || world.get().ride !== "walk");
      const aims =
        input.hold("aim") > 0.3 ||
        (input.device() === "pad" && world.get().ride === "walk" && sinks && !came && stands);
      if (ready && aims && !waits(t)) {
        lowers = t + LOWERS;
        if (!within) fetch();
      }
      if (ready && !within && out()) fetch();
      if (ready && mine() === "fingergun") learns();
      const drawn = ready && (out() || t < lowers);
      input.layer("armed", drawn);
      for (const [p, v] of flung) {
        const x = p.x + v.vx * dt,
          y = p.y + v.vy * dt,
          less = highOf(p) > 0 ? 1 : Math.exp(-SLOWS * dt);
        if (free(x, y)) Object.assign(p, { x, y });
        v.vx *= less;
        v.vy *= less;
        if (Math.hypot(v.vx, v.vy) < 0.15 && !highOf(p)) flung.delete(p);
      }
      const weapon = armOf(last, world.get().style, "none", chosen().age);
      if (!within && weapon !== "empty") inner?.step(dt, house, false, weapon);
      if (within && weapon !== "empty") inner?.step(dt, house, drawn, weapon);
      const fires = weapon === "empty" ? false : gun?.step(dt, drawn && !within, [], weapon).bang;
      if (!fires) return;
      if (bang?.t !== t) bang = { x: me.x, y: me.y, t, far: STARTLES };
      did(byGrave(me) ? "memorial" : "bang");
      alarm.raise({ kind: "shot", x: me.x, y: me.y, by: "player", t });
      happen("fired", byGrave(me) ? "memorial" : "street");
    },
    fallen: (p: Person): boolean => hit.has(p),
    lying: (): ReadonlyMap<Person, number> => hit,
    knock: (p: Person, vx = 0, vy = 0, bleeds?: boolean, thrown = (): boolean => false): void => {
      if (!taught || hit.has(p)) return;
      const fast = Math.hypot(vx, vy);
      if (!thrown() && fast > 1) flung.set(p, { vx, vy, up: Math.min(5.5, 0.8 + fast * 0.28), since: uni.uT.value });
      falls(p, bleeds === undefined ? STARTLES / 2 : 0, bleeds ?? true);
    },
    rises: (p: Person): void => {
      hit.delete(p);
    },
    high: highOf,
    teach: (): void => {
      if (taught !== null) return;
      taught = false;
      crowd
        .learn("undead-4")
        .then(() => {
          taught = true;
        })
        .catch((e: unknown) => {
          taught = null;
          console.warn("nobody can fall", String(e));
        });
    },
    taught: (): boolean => taught === true,
    order: (p: Person): Order | null => {
      const since = wet.get(p),
        sits = since === undefined || hit.has(p) ? null : sitting(since, p.own, uni.uT.value);
      if (sits) return sits;
      const game = hit.has(p) ? null : playing(p);
      if (game)
        return game.act === "refuses" || game.act.startsWith("paint")
          ? { ...game, pace: 0.02, to: [me.x - p.x, me.y - p.y] }
          : game;
      const now = plight(p, p, p.own * 0.3247, { hit, ducked, bang }, uni.uT.value, {
        struck: long("struck"),
        duck: long("duck"),
      });
      return now?.act === "jog" ? { ...now, pace: FLEES } : now && flung.has(p) ? { ...now, high: highOf(p) } : now;
    },
    away: (): void => {
      hand(false);
      lowers = -9;
    },
    calm: (): void => {
      hand(false);
      lowers = -9;
      bang = PEACE.bang;
      ducked.clear();
    },
    rest: (on: boolean, keepsHand = false): void => {
      if (on === rests) return;
      rests = on;
      if (!keepsHand) hand(false);
      lowers = -9;
      if (on) {
        input.layer("armed", false);
        inner?.away();
        gun?.stow();
        gun = null;
        asked = false;
      }
    },
  };
};
