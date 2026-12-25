import { hush, note, show } from "../chrome/view";
import { input } from "../controls";
import { me, uni } from "../core";
import type { Folk, Order, Person } from "../folk";
import type { Stage } from "../games";
import { register } from "../games/register.ts";
import { rowOf } from "../people/clothes";
import { rows, type Vehicle } from "../player/move.ts";
import { type Mount, taken } from "../player/taken.ts";
import type { Parked, Ride } from "../traffic";
import { world } from "../world";
import { rules } from "./law.ts";
import { changes, KINDS, waiting } from "./stands.ts";
import { headway, landing, meant, rides, type Spot, upset } from "./taking.ts";
import { wanted } from "./wanted.ts";
import { whistle } from "./whistle.ts";

export type Site = Pick<Stage, "crowd" | "player" | "free" | "street" | "pose" | "turn" | "stands" | "ground">;
type Loose = Folk["herd"][number];
type Prize = Spot & { ride?: Ride; stands?: Parked; rider?: Person; loose?: Loose };
const TELLS = 1.2, STOCKS = 2, BESIDE = 0.6, SHOW = 1600, AWAY = 1.4, KEEPS = 12, GONE = 120;
/** Whatever somebody rides or has left standing near him, he can take, and leave anywhere again. */
export const taking = (site: Site) => {
  const robbed = new Map<Person, number>(), locked = new Map<string, Parked>(), gone = new Set<string>(), left: Parked[] = [], sound = whistle();
  let stocked = -99, near: Prize | null = null, said = 0, last = site.pose(), ruled: Folk | null = null;
  const law = wanted(site, sound, { board: (now) => show("game", now), caught: () => { const own = taken.now; if (!own) return ""; leave(); world.set({ ride: "walk" }); return rides.takes[own.model].says; } });
  const minded = (): boolean => { const { mounties, game } = world.get(); return mounties && game === "none"; };
  const did = (...deed: Parameters<typeof law.did>): void => { if (minded()) law.did(...deed); };
  const heard = (p: Spot) => { const dx = p.x - me.x, dy = p.y - me.y; return { left: Math.sin(Math.atan2(dy, dx) - me.look), far: Math.hypot(dx, dy) }; };
  const modelOf = ({ ride, stands }: Prize): string => (ride ?? stands)?.model ?? "horse";
  const mountOf = (p: Prize): Mount => { const model = modelOf(p); return { ride: rides.takes[model].ride as Vehicle, model, paint: p.ride ? `#${p.ride.paint.getHexString()}` : p.stands?.paint ?? "" }; };
  const thing = ({ ride, stands, rider, loose }: Prize): object | undefined => ride ?? stands ?? rider ?? loose;
  const same = (a: Prize | null, b: Prize): boolean => a !== null && thing(a) === thing(b);
  const offers = (): Prize[] => {
    const street = site.street(), open = (model: string): boolean => model in rides.takes;
    return [...(street ? [...street.rides.filter((r) => r.rider && !r.rider.child && open(r.model) && !rowOf(street.who(r)).spared).map((ride) => ({ x: ride.x, y: ride.y, ride })), ...street.parked.filter((s) => open(s.model)).map((stands) => ({ x: stands.x, y: stands.y, stands }))] : []), ...(site.crowd()?.herd ?? []).map((loose) => ({ x: loose.x, y: loose.y, loose }))];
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
    const one = street?.park({ model: own.model, paint: own.paint, ...side, z, face });
    if (one) left.push(one);
  };
  const take = (): boolean => {
    const street = site.street(), crowd = site.crowd(), prize = near;
    if (!prize || !street || !crowd) return false;
    const mount = mountOf(prize), from = { x: me.x, y: me.y };
    let at: { x: number; y: number; z: number; face: number };
    if (prize.ride) {
      const got = street.take(prize.ride);
      if (!got) return false;
      const spot = landing(got, from, rides.aside, site.free), who = crowd.alight(got.rider, { ...spot, z: got.z, face: Math.atan2(got.y - spot.y, got.x - spot.x) });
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
    if (taken.now) leave();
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
    const beat = law.order(p);
    if (beat || !robbed.size) return beat;
    const since = robbed.get(p), now = since === undefined ? null : upset(rides.robbed, since, uni.uT.value);
    if (!now) { if (since !== undefined) robbed.delete(p); return null; }
    const dx = me.x - p.x, dy = me.y - p.y;
    return now.act === "jog" ? (Math.hypot(dx, dy) < AWAY ? { act: "fist", since: now.since } : { act: "jog", pace: now.pace ?? rows.walk.cruise / 2, to: [dx, dy] }) : { act: now.act, since: now.since };
  };
  const reachable = (): boolean => input.layers.every((l) => l in register) && (input.device() !== "pad" || input.active.some((c) => c.action === "take" && c.gamepad.length > 0));
  return {
    step: (dt: number, out: boolean): void => {
      const crowd = site.crowd(), pose = site.pose(), own = taken.now, here = site.player();
      if (crowd && ruled !== crowd) { ruled = crowd; crowd.minds({ least: 0, begin: () => {}, of }); }
      if (own && world.get().ride !== own.ride) leave();
      last = pose;
      if (out) stock();
      if (minded()) law.step(dt, { here: here !== null, speed: pose.speed, riding: pose.ride !== null, robbed: [...robbed.keys()] }); else law.drop(dt, world.get().game === "none");
      const was = near, eye = { x: me.x, y: me.y, look: me.look }, riders = law.riders(), known = (all: Prize[]): Prize[] => all.map((p) => (was && same(was, p) ? Object.assign(was, { x: p.x, y: p.y }) : p));
      near = out && here && !law.held() && reachable() && pose.speed < rules.swift ? meant(eye, known(offers()), rides.reach, was) ?? meant(eye, known(riders.map((rider): Prize => ({ x: rider.x, y: rider.y, rider }))), rides.leaps, was) : null;
      taken.near = near ? mountOf(near) : riders.length || crowd?.herd.length ? { ride: "horse", model: "horse", paint: "" } : null;
      if (!near) { if (was) hush(); said = 0; return; }
      if (near !== was || uni.uT.value - said > TELLS) { said = uni.uT.value; note({ symbol: "", says: `${pose.ride ? "Swap for the" : "Take the"} ${rides.takes[modelOf(near)].says}`, action: "take" }, SHOW); }
    },
  };
};
