import { cityOf } from "../../base/city-styles/city.ts";
import { happen } from "../../base/core/game-events.ts";
import { heard } from "../../base/core/hearing.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { post } from "../../base/core/toast-queue.ts";
import { hush, note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { CLOSED } from "../../life/aircraft/airspace-limits.ts";
import { FIGHTER, HELI, heliOf, KINDS as PLANES } from "../../life/aircraft/helicopter-kinds.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import type { Folk, Person } from "../../life/people/person.ts";
import { busTake } from "../../life/public-transport/bus-takeover.ts";
import type { Ride } from "../../life/traffic/ride.ts";
import type { Small } from "../../life/traffic/rounds.ts";
import { boatRow, isBoat } from "../../place/nature/water/boat-rules.ts";
import type { waterside } from "../../place/nature/water/boaters.ts";
import { costs } from "../../place/nature/water/dock.ts";
import { offered, type Seat } from "../../place/street/sitting/seat-registry.ts";
import { runaway } from "../../place/street/street-life/runaway.ts";
import { workModel } from "../../place/street/street-life/works.ts";
import type { escorting } from "../air-combat/escort-mission.ts";
import { mayRide, TOO_SMALL } from "../character/age-limits.ts";
import { chosen, tiny, young } from "../character/current-character.ts";
import { engined, glass } from "../drinking/drink-state.ts";
import { purse } from "../money/index.ts";
import { type Mount, taken, worn } from "../player/current-vehicle.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { hundred, made, makeOf, lineOf as tellsOf } from "./car-makes.ts";
import type { damage } from "./damage.ts";
import type { Sort } from "./despawn-rules.ts";
import { lineOf, whoOf } from "./drivers.ts";
import { firstOf } from "./garage.ts";
import { shelf } from "./garage-storage.ts";
import type { wanted } from "./law-enforcement.ts";
import { clears, known, parkedOwn, parks, stay } from "./leaving-vehicles.ts";
import type { medics } from "./medics.ts";
import { oath } from "./officer-costume.ts";
import { nothingStolen } from "./protected-places.ts";
import { empty, minded, mountOf, refuses, thing } from "./stealable-things.ts";
import { BESIDE, SHOW } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import type { hoist } from "./tow-lift.ts";
import type { Spot } from "./vehicle-theft.ts";
import { headway, landing, rides } from "./vehicle-theft.ts";
import { byGrave, GRAVE } from "./war-memorial.ts";

interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
  boats: { canal: () => Awaited<ReturnType<typeof waterside>> | null; board: (seat: Seat) => boolean } | undefined;
  leave: (roll?: { vx: number; vy: number }) => void;
  motorOf: (model: string) => ReturnType<NonNullable<ReturnType<Site["street"]>>["make"]> | null;
  did: (...deed: Parameters<ReturnType<typeof wanted>["did"]>) => void;
  force: ReturnType<typeof escorting>;
  strong: ReturnType<typeof hoist>;
  help: ReturnType<typeof medics>;
  dented: ReturnType<typeof damage>;
}

const alongside = ({ x, y, look }: Spot & { look: number }): (Spot & { face: number })[] =>
  ASIDE.map((k) => ({ x: x - Math.sin(look) * k, y: y + Math.cos(look) * k, face: look }));
const ASIDE = [3, -3, 5, -5];
const PERCHES = 0.8,
  KERB = 45,
  APART = 3,
  GRAVEL = 8,
  LOFTY = 260,
  OVER = 150;
const LATELY = 0.7,
  SHOUTS = 2.5;

export const takingVehicles = (state: TheftState, needs: Needs) => {
  const tooSmall = (): boolean => {
    note({ symbol: "", says: TOO_SMALL }, SHOW);
    if (minded()) needs.law.small();
    return true;
  };
  const keepsIt = (one: { model: string; paint: string }, quiet = false): void => {
    const first = shelf.gains(one),
      make = past() ? undefined : makeOf(one.model, one.paint);
    if (make)
      post({
        title: make.name,
        line: tellsOf(make, hundred(made(rows.car, one.model, one.paint))),
        least: SHOW * 2,
      });
    if (first && !quiet) note({ symbol: "", says: "Yours now, it's on the wheel" }, SHOW * 3);
  };
  const standable = (x: number, y: number): boolean =>
    needs.site.free(x, y) ||
    (me.lift > 1 &&
      needs.site.above !== undefined &&
      Math.abs(needs.site.above.top(x, y) - needs.site.pose().z) < PERCHES);
  const boards = (): boolean => {
    const no = glass.no();
    if (no && !jet.now && jets.hint()) {
      note({ symbol: "airplane", says: no });
      return true;
    }
    if (!jet.now && !state.near && !state.last.ride && oath() && jets.hint()) return refuses();
    const got = jet.now || (!state.near && !state.last.ride) ? jets.use(standable) : null;
    if (!got) return false;
    if (got === "took") {
      const what = heliOf(jet.now?.kind ?? 0)?.gives ?? (jet.now?.kind === FIGHTER ? "fighter" : "jet");
      needs.did(what, true);
      if (what !== "jet") happen("took", what);
      needs.force.steals();
    }
    if (jet.now) {
      state.gun?.away();
      needs.site.turn(jet.run.face);
      keepsIt({ model: PLANES[jet.now.kind].says, paint: "" }, jet.now.kind < 2);
    }
    return true;
  };
  const mounts = (
    mount: Mount,
    at: { x: number; y: number; z: number; face: number },
    as: Sort,
    small: Small | null,
    had: number,
  ): void => {
    state.sort = as;
    state.his = small;
    if (small)
      small.his = () => {
        const p = needs.site.pose();
        return { x: p.x, y: p.y, z: p.z, face: p.face, v: p.speed, works: true };
      };
    state.gun?.away();
    state.near = state.lately = null;
    hush();
    state.began = uni.uT.value;
    taken.now = mount;
    worn.now = had;
    state.rode = mount.ride;
    me.x = at.x;
    me.y = at.y;
    needs.site.turn(at.face);
    world.set({ ride: mount.ride });
    state.last = { ...at, speed: 0, ahead: 0, stands: true, drift: 0, ride: mount.ride };
  };
  const mighty = (pose = needs.site.pose()): boolean =>
    tiny() && !pose.ride && !pose.sits && !me.indoors && me.lift < 0.3 && world.get().game === "none";
  const take = (): boolean => {
    if (needs.strong.holds() || mighty()) {
      const done = needs.strong.press(needs.site.pose());
      if (done === null) note({ symbol: "", says: "No room for it here" }, SHOW);
      else if (done) {
        hush();
        if (needs.strong.holds()) happen("power", "lift");
      }
      if (done !== false) return true;
    }
    if (
      young() &&
      !jet.now &&
      ((!state.near && !state.last.ride && jets.hint()) ||
        (state.near && !mayRide(chosen().age, mountOf(state.near).ride)))
    )
      return tooSmall();
    if (!state.near && state.nearBoat && needs.boats) {
      if (young()) return tooSmall();
      const { model, rent = null } = state.nearBoat,
        pays = costs({ rent }, purse.get().money);
      if (oath() && !pays && !state.nearBoat.his) return refuses();
      const got = state.nearBoat.take(needs.boats.board);
      if (!got) return false;
      const crowd = needs.site.crowd(),
        shore = got.shore;
      if (crowd && shore)
        for (const id of got.people) {
          const face = Math.atan2(shore.y - me.y, shore.x - me.x),
            p = crowd.alight(id, { ...shore, face });
          if (p) runaway.from(p, me);
        }
      if (got.first) {
        if (pays) purse.trade({ sum: -pays, says: `Rented a ${boatRow[model].says}` });
        else {
          needs.did(
            model === "tour" ? "tourboat" : model === "police-boat" ? "policeboat" : "boat",
            true,
            boatRow[model].says,
          );
          happen("took", model);
        }
        keepsIt({ model, paint: "" });
        if (got.people.length && shore) note({ symbol: "", says: "I was using that." }, SHOW);
      }
      state.nearBoat = null;
      return true;
    }
    if (boards()) return true;
    if (state.wagon) {
      world.set({ ride: "walk" });
      hush();
      return true;
    }
    const street = needs.site.street(),
      crowd = needs.site.crowd(),
      prize = state.near ?? (state.lately && uni.uT.value - state.lately.t < LATELY ? state.lately.prize : null);
    if (!prize || !street || !crowd) return false;
    const no = glass.no();
    if (no && engined(mountOf(prize).ride)) {
      note({ symbol: "steeringwheel", says: no });
      return true;
    }
    const mount = mountOf(prize),
      from = { x: me.x, y: me.y },
      bare = empty(prize),
      again = known(state, thing(prize)),
      own = me.dream > 0 || bare || !!prize.loose || again !== undefined,
      mine = prize.loose?.kind ?? null;
    if (!own && (nothingStolen(me) || oath())) return refuses();
    let at: { x: number; y: number; z: number; face: number },
      had = 0,
      got2: Small | null = null,
      got3: Ride | null = null,
      shouts: string | null = null;
    if (prize.bus) {
      if (young()) return tooSmall();
      const got = prize.bus.take();
      if (!got) return false;
      const { model } = mount,
        { says, deed = "ride" } = rides.takes[model];
      const driver = getsOut(crowd, { ...got, model }, state.robbed.crew(model, got.own), says, busTake.coach.wide);
      shouts = lineOf(whoOf(model), got.own, says);
      if (driver.who) state.alighted.set(driver.who, uni.uT.value + busTake.curb.grace);
      needs.did(model === "bendy" ? "bendy" : deed, true, says);
      const dx = Math.cos(got.face),
        dy = Math.sin(got.face),
        { first, step, across } = busTake.curb;
      got.passengers.forEach((id, n) => {
        const back = Math.floor(n / 2) * step,
          side = first + (n % 2) * across;
        const x = got.door.x - dx * back + dy * side,
          y = got.door.y - dy * back - dx * side;
        const to = needs.site.free(x, y)
          ? { x, y }
          : landing({ ...got.door, face: got.face }, got, first, needs.site.free);
        const p = crowd.alight(id, { ...to, z: needs.site.ground(to.x, to.y), face: got.face - Math.PI / 2 });
        if (p) {
          state.alighted.set(p, uni.uT.value + busTake.curb.grace);
          runaway.from(p, got);
        }
      });
      mount.joint = got.joint;
      at = got;
    } else if (prize.ride) {
      const helped = needs.help.empty(prize.ride) || needs.dented.empty(prize.ride),
        got = street.take(prize.ride);
      if (!got) return false;
      if (helped) {
        const { says, deed = "ride" } = rides.takes[got.model];
        shouts = lineOf(whoOf(got.model), got.own, says);
        needs.did(deed, true, says);
      } else if (!bare) {
        const { says, deed = "ride" } = rides.takes[got.model],
          left2 = getsOut(
            crowd,
            got,
            got.rider ? [got.rider] : got.people.length ? got.people : state.robbed.crew(got.model, got.own),
            says,
            needs.motorOf(got.model)?.wide ?? null,
          );
        shouts = left2.says;
        needs.did(deed, left2.who !== null, says);
      }
      got3 = got.wagon ?? null;
      at = got;
    } else if (prize.small) {
      got2 = prize.small;
      at = { x: got2.x, y: got2.y, z: got2.z, face: got2.face };
      if (!got2.his) {
        const { says } = rides.takes[got2.fleet],
          left2 = getsOut(
            crowd,
            { ...at, model: got2.fleet, own: got2.slot },
            state.robbed.crew(got2.fleet, got2.slot),
            says,
            got2.wide,
          );
        shouts = left2.says;
        needs.did("ride", left2.who !== null, says);
      }
    } else if (prize.stands) {
      at = prize.stands;
      const key = [...state.locked].find(([, one]) => one === prize.stands)?.[0];
      if (key) {
        state.locked.delete(key);
        state.gone.add(key);
        if (me.dream <= 0)
          needs.did(rides.takes[prize.stands.model].deed ?? "ride", false, rides.takes[prize.stands.model].says);
      }
      const { model, driver } = prize.stands;
      if (driver !== undefined) {
        const { says, deed = "ride" } = rides.takes[model];
        const left2 = getsOut(
          crowd,
          { ...at, model, own: driver },
          state.robbed.crew(model, driver),
          says,
          needs.motorOf(model)?.wide ?? null,
        );
        shouts = left2.says;
        needs.did(deed, left2.who !== null, says);
      }
      street.unpark(prize.stands);
      had = state.suffered.get(prize.stands) ?? 0;
      mount.flat = state.flats.has(prize.stands);
    } else if (prize.rider) {
      const { x, y, z, face } = prize.rider;
      at = { x, y, z, face };
      needs.law.unhorse(prize.rider, landing(at, from, rides.aside * 1.3, needs.site.free));
      needs.did("horse", true);
    } else if (prize.loose) {
      at = prize.loose;
      crowd.herd.splice(crowd.herd.indexOf(prize.loose), 1);
    } else return false;
    if (!own) happen("took", mount.model);
    if (taken.now) needs.leave();
    if (again) state.left.splice(state.left.indexOf(again), 1);
    state.steed = mine;
    state.wagon = got3;
    mounts(
      mount,
      { ...at, face: prize.bus ? at.face : headway(at, needs.site.free) },
      again?.sort === "own" ? "own" : "took",
      got2,
      had,
    );
    keepsIt({ model: mount.model, paint: mount.paint });
    if (shouts) {
      state.said = state.began + SHOUTS;
      note({ symbol: "", says: shouts }, SHOW * 2);
    }
    return true;
  };
  const brings = (out: boolean): void => {
    const { asks, lends } = shelf,
      own = lends ?? (asks === null ? null : (shelf.of(asks) ?? firstOf(asks))),
      street = needs.site.street(),
      pose = needs.site.pose(),
      says = (line: string): void => {
        note({ symbol: "", says: line }, SHOW * 2);
      };
    shelf.asks = null;
    shelf.lends = null;
    if (!own || !street || needs.law.held() || (workModel(own.model) && !cityOf(world.get().style).works)) return;
    if (!out) {
      says("Go outside first");
      return;
    }
    if (pose.sits || offered.carried) {
      says("Get up first");
      return;
    }
    if (isBoat(own.model)) {
      if (young()) {
        tooSmall();
        return;
      }
      const water = needs.boats?.canal();
      if (!water?.openWater()) {
        says("The boats are out from May to October");
        return;
      }
      if (!needs.boats || !water.borrow(own.model, needs.boats.board)) says("You are too far from the water");
      return;
    }
    const no = glass.no(),
      plane = PLANES.findIndex((p) => p.says === own.model);
    if (no) {
      says(no);
      return;
    }
    if (plane >= 0) {
      if (jet.now) return;
      if (taken.now) needs.leave();
      const closed = Math.hypot(me.x - CLOSED.x, me.y - CLOSED.y) < CLOSED.far + OVER;
      if (plane < HELI || closed) me.lift = Math.max(me.lift, closed ? CLOSED.high + OVER : LOFTY);
      state.gun?.away();
      jets.given(me.look, me.lift, plane);
      return;
    }
    if (jet.now) {
      says(jet.run.down ? "Get out first" : "Land first");
      return;
    }
    const { ride, says: name } = rides.takes[own.model],
      kind = ride as Vehicle,
      { long, wide: half } = rows[kind],
      body = needs.motorOf(own.model) ?? { front: long, rear: -long, wide: half * 2 },
      was = lends ? undefined : parkedOwn(state, needs.site, own),
      as: Sort = lends ? "took" : "own",
      small = rows[kind].draw === "none";
    if (!small && !street.ready(own.model)) {
      Object.assign(shelf, { asks, lends });
      return;
    }
    const room = ({ x, y, face }: Spot & { face: number }): boolean => {
      const c = Math.cos(face),
        s = Math.sin(face);
      return (
        !byGrave({ x, y }, GRAVE.far + GRAVEL) &&
        [body.front, (body.front + body.rear) / 2, body.rear].every((a) =>
          [-1, 0, 1].every((b) =>
            needs.site.free(x + c * a - (s * b * body.wide) / 2, y + s * a + (c * b * body.wide) / 2),
          ),
        ) &&
        ![...street.rides, ...street.parked].some(
          (r) => r !== was?.thing && Math.hypot(r.x - x, r.y - y) < body.front + APART,
        )
      );
    };
    const { on, spots } = past()
        ? { on: true, spots: lends ? alongside(me) : [] }
        : street.kerb(me.x, me.y, KERB, body.wide),
      mount: Mount = { ride: kind, model: own.model, paint: own.paint };
    const here =
        !lends && me.lift < 1 && !pose.ride && (on || !spots.length)
          ? [...(spots[0] ? [spots[0].face] : []), ...[0, 0.5, 1, 1.5].map((k) => me.look + k * Math.PI)]
              .map((face) => ({ x: me.x, y: me.y, face }))
              .find(room)
          : undefined,
      spot = here ?? spots.find(room);
    if (!spot) {
      says("No room for it here");
      return;
    }
    const lent = small ? (needs.site.lends?.(own.model, spot) ?? null) : null,
      z = needs.site.ground(spot.x, spot.y) ?? pose.z;
    if (small && !lent) {
      says(uni.uSeason.value.x > 0 ? "No room for it here" : "It only comes out when there is snow");
      return;
    }
    if (was) clears(state, was);
    if (here) {
      state.steed = null;
      state.wagon = null;
      mounts(mount, { ...here, z }, "own", lent, 0);
      return;
    }
    if (lent)
      stay(
        state,
        lent,
        name,
        () => needs.site.machines().includes(lent),
        () => {
          lent.his = "goes";
        },
        as,
      );
    else if (
      !parks(state, needs.site, { model: own.model, paint: own.paint, x: spot.x, y: spot.y, z, face: spot.face }, as)
    ) {
      says("No room for it here");
      return;
    }
    says(
      `${lends ? "One" : "Your"} ${name} is at the roadside, ${Math.max(1, Math.round(Math.hypot(spot.x - me.x, spot.y - me.y)))} m away`,
    );
  };
  const getsOut = (
    crowd: Folk,
    { model, own, x, y, z, face }: { model: string; own: number; x: number; y: number; z: number; face: number },
    folks: readonly string[],
    ride: string,
    wide: number | null,
  ): { who: Person | null; says: string | null } => {
    let first: Person | null = null,
      says: string | null = null;
    for (const [k, id] of folks.entries()) {
      const back = k > 1 ? k - 1 : 0,
        at = { x: x - Math.cos(face) * back, y: y - Math.sin(face) * back, face },
        by = k ? { x: at.x * 2 - me.x, y: at.y * 2 - me.y } : me,
        to = landing(at, by, wide === null ? rides.aside : wide / 2 + BESIDE, needs.site.free),
        p = crowd.alight(
          id,
          { ...to, z, face: Math.atan2(y - to.y, x - to.x) },
          whoOf(model).officer ? "officer" : undefined,
        ),
        line = p && state.robbed.lost(p, model, own, ride, k === 0);
      if (k || !p) continue;
      first = p;
      says = line;
      state.sound.shout(heard(p, me), id.startsWith("Female"));
    }
    return { who: first, says };
  };
  return { tooSmall, keepsIt, standable, boards, mounts, mighty, take, brings, getsOut };
};
