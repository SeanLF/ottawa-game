import { hush, note, show } from "../chrome/view";
import { input } from "../controls";
import { me, uni } from "../core";
import type { Folk, Order, Person } from "../folk";
import type { Stage } from "../games";
import type { Board } from "../games/board";
import { register } from "../games/register.ts";
import { happen } from "../happens.ts";
import { rowOf } from "../people/clothes";
import { rows, type Vehicle } from "../player/move.ts";
import { type Mount, taken } from "../player/taken.ts";
import type { Parked, Ride } from "../traffic";
import { world } from "../world";
import { armed } from "./armed.ts";
import { rules } from "./law.ts";
import { changes, KINDS, waiting } from "./stands.ts";
import { beside, headway, landing, meant, rides, type Spot, upset } from "./taking.ts";
import { wanted } from "./wanted.ts";
import { whistle } from "./whistle.ts";

export type Site = Pick<Stage, "crowd" | "player" | "free" | "street" | "pose" | "turn" | "stands" | "ground" | "view">;
type Loose = Folk["herd"][number];
type Prize = Spot & { ride?: Ride; stands?: Parked; rider?: Person; loose?: Loose };
const TELLS = 1.2, STOCKS = 2, BESIDE = 0.6, SHOW = 1600, AWAY = 1.4, KEEPS = 12, GONE = 120, LONG = 0.35, EMPTY: Board = { counts: [], sight: "off", hits: 0, hurts: 0, line: "", again: false };
const ROOMS = new Set(["armed", "wheel", "thumb", ...Object.keys(register)]);
/** Whatever somebody rides or has left standing near him, he can take, and leave anywhere again. */
export const taking = (site: Site) => {
  const robbed = new Map<Person, number>(), locked = new Map<string, Parked>(), gone = new Set<string>(), left: Parked[] = [], sound = whistle();
  let stocked = -99, near: Prize | null = null, said = 0, last = site.pose(), ruled: Folk | null = null, gun: ReturnType<typeof armed> | null = null, told = "null", pressed = 0;
  const law = wanted(site, sound, () => { const own = taken.now; gun?.calm(); if (!own) return ""; leave(); world.set({ ride: "walk" }); return rides.takes[own.model].says; }, (p) => gun?.fallen(p) ?? false);
  const minded = (): boolean => { const { mounties, game } = world.get(); return mounties && game === "none"; };
  const did = (...deed: Parameters<typeof law.did>): void => { if (minded()) law.did(...deed); };
  const heard = (p: Spot) => { const dx = p.x - me.x, dy = p.y - me.y; return { left: Math.sin(Math.atan2(dy, dx) - me.look), far: Math.hypot(dx, dy) }; };
  const modelOf = ({ ride, stands }: Prize): string => (ride ?? stands)?.model ?? "horse";
  const mountOf = (p: Prize): Mount => { const model = modelOf(p); return { ride: rides.takes[model].ride as Vehicle, model, paint: p.ride ? `#${p.ride.paint.getHexString()}` : p.stands?.paint ?? "" }; };
  const thing = ({ ride, stands, rider, loose }: Prize): object | undefined => ride ?? stands ?? rider ?? loose;
  const same = (a: Prize | null, b: Prize): boolean => a !== null && thing(a) === thing(b);
  const motorOf = (model: string) => (rows[rides.takes[model]?.ride as Vehicle]?.found ? site.street()?.make(model) ?? null : null);
  /** Where he would get in: the nearest point of the body, for a car is long. */
  const side = (at: Spot, dx: number, dy: number, body: { front: number; rear: number; wide: number } | null): Spot => (body ? beside(at, dx, dy, body, me) : { x: at.x, y: at.y });
  const offers = (): Prize[] => {
    const street = site.street(), open = (model: string): boolean => model in rides.takes;
    return [...(street ? [...street.rides.filter((r) => open(r.model) && (r.rider ? !r.rider.child && !rowOf(street.who(r)).spared : r.yard !== null)).map((ride) => ({ ...side(ride, ride.dx, ride.dy, ride.rider ? null : ride), ride })), ...street.parked.filter((s) => open(s.model)).map((stands) => ({ ...side(stands, Math.cos(stands.face), Math.sin(stands.face), motorOf(stands.model)), stands }))] : []), ...(site.crowd()?.herd ?? []).map((loose) => ({ x: loose.x, y: loose.y, loose }))];
  };
  const far = (p: Spot): boolean => Math.hypot(p.x - me.x, p.y - me.y) > GONE;
  /** Bikes stand at the bike stands around him; the ones he took do not come back, and what he left behind long ago is cleared away. */
  const stock = (): void => {
    const street = site.street(), herd = site.crowd()?.herd ?? [], t = uni.uT.value;
    if (!street || t - stocked < STOCKS) return;
    stocked = t;
    const { room } = rides.stands, { put, away } = changes(locked, waiting(site.stands(KINDS, me.x, me.y, room * 1.3), me, me.dream > 0), gone);
    for (const key of away) { const one = locked.get(key); locked.delete(key); if (one) street.unpark(one); }
    for (const { key, ...w } of put) { const one = site.free(w.x, w.y) && street.park({ ...w, z: site.ground(w.x, w.y) }); if (one) locked.set(key, one); }
    if (left.length > KEEPS) { const k = left.findIndex(far); if (k >= 0) street.unpark(left.splice(k, 1)[0]); }
    const k = herd.findIndex(far);
    if (k >= 0) herd.splice(k, 1);
  };
  /** What he took stays where he gets off it. */
  const leave = (): void => {
    const own = taken.now, street = site.street(), crowd = site.crowd(), horse = law.horse();
    taken.now = null;
    if (!own) return;
    const { x, y, z, face } = last, side = [1, -1].map((s) => ({ x: x + Math.sin(face) * BESIDE * s, y: y - Math.cos(face) * BESIDE * s })).find((p) => site.free(p.x, p.y)) ?? { x, y };
    if (own.ride === "horse") { if (horse !== null) crowd?.herd.push({ kind: horse, ...side, z, face }); return; }
    const motor = motorOf(own.model), one = street?.park({ model: own.model, paint: own.paint, ...(motor ? { x, y } : side), z, face });
    if (motor) { const out = landing({ x, y, face }, { x: x - Math.sin(face), y: y + Math.cos(face) }, motor.wide / 2 + BESIDE, site.free); me.x = out.x; me.y = out.y; }
    if (one) left.push(one);
  };
  const driver = (crowd: Folk): string => { const all = crowd.people.filter((p) => !crowd.child(p) && !crowd.spared(p) && !law.is(p)); return all.length ? crowd.nameOf(all[Math.floor(Math.random() * all.length)]).replace(/-.*$/, "") : "Male_Adult_01"; };
  const take = (): boolean => {
    const street = site.street(), crowd = site.crowd(), prize = near;
    if (!prize || !street || !crowd) return false;
    const mount = mountOf(prize), from = { x: me.x, y: me.y }, own = me.dream > 0 || !!prize.loose || (!!prize.stands && left.includes(prize.stands));
    let at: { x: number; y: number; z: number; face: number };
    if (prize.ride) {
      const got = street.take(prize.ride);
      if (!got) return false;
      const motor = motorOf(got.model), spot = landing(got, from, motor ? motor.wide / 2 + BESIDE : rides.aside, site.free), who = crowd.alight(got.rider || driver(crowd), { ...spot, z: got.z, face: Math.atan2(got.y - spot.y, got.x - spot.x) });
      if (who) { robbed.set(who, uni.uT.value); sound.shout(heard(who), crowd.nameOf(who).startsWith("Female")); }
      did("ride", who !== null, rides.takes[got.model].says);
      at = got;
    } else if (prize.stands) {
      at = prize.stands;
      const key = [...locked].find(([, one]) => one === prize.stands)?.[0], k = left.indexOf(prize.stands);
      if (k >= 0) left.splice(k, 1);
      if (key) { locked.delete(key); gone.add(key); if (me.dream <= 0) did("ride", false, rides.takes[prize.stands.model].says); }
      street.unpark(prize.stands);
    } else if (prize.rider) {
      const { x, y, z, face } = prize.rider;
      at = { x, y, z, face };
      law.unhorse(prize.rider, landing(at, from, rides.aside * 1.3, site.free));
      did("horse", true);
    } else if (prize.loose) { at = prize.loose; crowd.herd.splice(crowd.herd.indexOf(prize.loose), 1); }
    else return false;
    if (!own) happen("took", mount.model);
    if (taken.now) leave();
    gun?.away();
    near = null;
    hush();
    taken.now = mount;
    me.x = at.x;
    me.y = at.y;
    const face = headway(at, site.free);
    site.turn(face);
    world.set({ ride: mount.ride });
    last = { ...at, face, speed: 0, ride: mount.ride };
    return true;
  };
  input.on("take", take);
  const of = (p: Person): Order | null => {
    const beat = (gun?.fallen(p) ? null : law.order(p)) ?? gun?.order(p) ?? null;
    if (beat || !robbed.size) return beat;
    const since = robbed.get(p), now = since === undefined ? null : upset(rides.robbed, since, uni.uT.value);
    if (!now) { if (since !== undefined) robbed.delete(p); return null; }
    const dx = me.x - p.x, dy = me.y - p.y;
    return now.act === "jog" ? (Math.hypot(dx, dy) < AWAY ? { act: "fist", since: now.since } : { act: "jog", pace: now.pace ?? rows.walk.cruise / 2, to: [dx, dy] }) : { act: now.act, since: now.since };
  };
  /** With a gun in his hand the button loads it, so there he holds it down for a ride. */
  const holds = (): boolean => input.device() === "pad" && !input.active.some((c) => c.action === "take" && c.gamepad.length);
  const hint = (p: Prize, swaps: boolean): string => { const what = `${swaps ? "swap for" : "take"} the ${rides.takes[modelOf(p)].says}`; return holds() ? `Hold to ${what}` : what[0].toUpperCase() + what.slice(1); };
  /** One display for the leaves and the pistol; a game has its own. */
  const shows = (): void => {
    const now = gun?.state(), up = now?.up ?? false, leaves = law.board(), board = leaves || up ? { ...(leaves ?? EMPTY), sight: !now || !up ? "off" as const : now.aim > 0.5 ? "aim" as const : "hip" as const, hits: now?.hits ?? 0 } : null, next = JSON.stringify(board);
    if (next !== told) { told = next; show("game", board); }
  };
  return {
    law,
    step: (dt: number, out: boolean): void => {
      const crowd = site.crowd(), pose = site.pose(), own = taken.now, here = site.player();
      if (crowd && ruled !== crowd) { ruled = crowd; crowd.minds({ least: 0, begin: () => {}, of, placed: () => law.placed() }); gun = armed(crowd, site.view, law, (what) => { if (what !== "bang" || !law.leaves()) did(what, true); }); }
      if (own && world.get().ride !== own.ride) leave();
      last = pose;
      if (out) stock();
      if (minded()) law.step(dt, { here: here !== null, speed: pose.speed, riding: pose.ride !== null, inside: own !== null && rows[own.ride].found === true, robbed: [...robbed.keys()] }); else law.drop(dt);
      const { game } = world.get(), ready = out && input.layers.every((l) => ROOMS.has(l));
      gun?.rest(game !== "none");
      if (game === "none") { gun?.step(dt, ready && here !== null && pose.ride === null && !law.held()); shows(); } else told = "";
      const was = near, eye = { x: me.x, y: me.y, look: me.look }, riders = law.riders(), known = (all: Prize[]): Prize[] => all.map((p) => (was && same(was, p) ? Object.assign(was, { x: p.x, y: p.y }) : p));
      near = ready && here && !law.held() && pose.speed < rules.swift ? meant(eye, known(offers()), rides.reach, was) ?? meant(eye, known(riders.map((rider): Prize => ({ x: rider.x, y: rider.y, rider }))), rides.leaps, was) : null;
      taken.near = near ? mountOf(near) : riders.length || crowd?.herd.length ? { ride: "horse", model: "horse", paint: "" } : null;
      pressed = input.hold("seize") > 0.3 ? pressed + dt : 0;
      if (near && pressed > LONG) { pressed = -Infinity; take(); return; }
      if (!near) { if (was) hush(); said = 0; return; }
      if (near !== was || uni.uT.value - said > TELLS) { said = uni.uT.value; note({ symbol: "", says: hint(near, pose.ride !== null), action: holds() ? "seize" : "take" }, SHOW); }
    },
  };
};
