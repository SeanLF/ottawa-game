import { happen } from "../happens.ts";
import { hush, note, show } from "../chrome/view";
import { input } from "../controls";
import { me, uni } from "../core";
import type { Folk, Order, Person } from "../folk";
import type { Stage } from "../games";
import type { Board } from "../games/board";
import { register } from "../games/register.ts";
import { rowOf } from "../people/clothes";
import { rows, type Vehicle } from "../player/move.ts";
import { type Mount, taken } from "../player/taken.ts";
import { dogAt } from "../rides/gangline.ts";
import type { Parked, Ride } from "../traffic";
import { world } from "../world";
import { armed } from "./armed.ts";
import { rules } from "./law.ts";
import { type Left, roomy, spots } from "./spots.ts";
import { changes, KINDS, waiting } from "./stands.ts";
import { headway, landing, meant, rides, type Spot, upset } from "./taking.ts";
import { wanted } from "./wanted.ts";
import { whistle } from "./whistle.ts";

export type Site = Pick<Stage, "crowd" | "player" | "free" | "street" | "pose" | "turn" | "stands" | "ground" | "view">;
type Loose = Folk["herd"][number];
type Prize = Spot & { ride?: Ride; stands?: Parked; rider?: Person; loose?: Loose };
const TELLS = 1.2, STOCKS = 2, BESIDE = 0.6, SHOW = 1600, AWAY = 1.4, KEEPS = 12, GONE = 120, LONG = 0.35, EMPTY: Board = { counts: [], sight: "off", hits: 0, hurts: 0, line: "", again: false };
const ROOMS = new Set(["armed", ...Object.keys(register)]);
/** Whatever somebody rides or has left standing near him, he can take, and leave anywhere again. */
export const taking = (site: Site) => {
  const robbed = new Map<Person, number>(), locked = new Map<string, Parked>(), gone = new Set<string>(), left: Parked[] = [], sound = whistle();
  const strewn = spots(site.stands), tied = new Map<string, Loose>();
  let steed: number | null = null, called = false, stocked = -99, near: Prize | null = null, said = 0, last = site.pose(), ruled: Folk | null = null, gun: ReturnType<typeof armed> | null = null, told = "null", pressed = 0;
  const law = wanted(site, sound, () => { const own = taken.now; gun?.calm(); if (!own) return ""; leave(); world.set({ ride: "walk" }); return rides.takes[own.model].says; });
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
  /** Before every sled that waits stand its dogs. */
  const teams = (): void => {
    const crowd = site.crowd(), street = site.street();
    crowd?.kennel.splice(0, Infinity, ...(street?.parked ?? []).flatMap((s, n) => { const row = rows[rides.takes[s.model].ride as Vehicle], team = "team" in row ? row.team : undefined; return team ? Array.from({ length: team.pairs * 2 }, (_, k) => { const at = dogAt(s, 0, team, 1, k); return { ...at, z: site.ground(at.x, at.y), own: n * 7 + k }; }) : []; }));
  };
  /** Horses stand tied near tables in the parks. */
  const stable = (want: readonly Left[]): void => {
    const crowd = site.crowd();
    if (!crowd) return;
    if (want.length && !called) { called = true; crowd.beast("horse").then((k) => { steed = k; }, (e) => { console.warn("no horses", String(e)); }); }
    for (const [key, one] of tied) if (!want.some((w) => w.key === key)) { const k = crowd.herd.indexOf(one); if (k >= 0) crowd.herd.splice(k, 1); tied.delete(key); }
    if (steed === null) return;
    for (const w of want) if (!tied.has(w.key) && !gone.has(w.key) && roomy(w, site.free)) { const one = { kind: steed, x: w.x, y: w.y, z: site.ground(w.x, w.y), face: w.face }; crowd.herd.push(one); tied.set(w.key, one); }
  };
  /** Bikes stand at the bike stands around him and other rides near benches and tables; the ones he took do not come back, and what he left behind long ago is cleared away. */
  const stock = (): void => {
    const street = site.street(), herd = site.crowd()?.herd ?? [], t = uni.uT.value;
    if (!street || t - stocked < STOCKS) return;
    stocked = t;
    const { room } = rides.stands, dream = me.dream > 0, about = strewn(me, uni.uSeason.value.x, dream), wide = new Map(about.map((l) => [l.key, l]));
    const { put, away } = changes(locked, [...waiting(site.stands(KINDS, me.x, me.y, room * 1.3), me, dream), ...about.filter((l) => l.kind !== "horse").map(({ key, x, y, face, model }) => ({ key, x, y, face, model, paint: "#ffffff" }))], gone);
    stable(about.filter((l) => l.kind === "horse"));
    for (const key of away) { const one = locked.get(key); locked.delete(key); if (one) street.unpark(one); }
    for (const { key, ...w } of put) { const long = wide.get(key), one = (long ? roomy(long, site.free) : site.free(w.x, w.y)) && street.park({ ...w, z: site.ground(w.x, w.y) }); if (one) locked.set(key, one); }
    if (left.length > KEEPS) { const k = left.findIndex(far); if (k >= 0) street.unpark(left.splice(k, 1)[0]); }
    const k = herd.findIndex(far);
    if (k >= 0) herd.splice(k, 1);
    teams();
  };
  /** What he took stays where he gets off it. */
  const leave = (): void => {
    const own = taken.now, street = site.street(), crowd = site.crowd(), horse = steed ?? law.horse();
    taken.now = null;
    if (!own) return;
    const { x, y, z, face } = last, side = [1, -1].map((s) => ({ x: x + Math.sin(face) * BESIDE * s, y: y - Math.cos(face) * BESIDE * s })).find((p) => site.free(p.x, p.y)) ?? { x, y };
    if (own.ride === "horse") { if (horse !== null) crowd?.herd.push({ kind: horse, ...side, z, face }); return; }
    const one = street?.park({ model: own.model, paint: own.paint, ...side, z, face });
    if (one) left.push(one);
    teams();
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
    } else if (prize.loose) {
      at = prize.loose;
      const key = [...tied].find(([, one]) => one === prize.loose)?.[0];
      crowd.herd.splice(crowd.herd.indexOf(prize.loose), 1);
      if (key) { tied.delete(key); gone.add(key); if (me.dream <= 0) did("ride", false, rides.takes[modelOf(prize)].says); }
    }
    else return false;
    if (taken.now) leave();
    teams();
    gun?.away();
    near = null;
    hush();
    taken.now = mount;
    happen("took", mount.model);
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
    const beat = law.order(p) ?? gun?.order(p) ?? null;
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
    step: (dt: number, out: boolean): void => {
      const crowd = site.crowd(), pose = site.pose(), own = taken.now, here = site.player();
      if (crowd && ruled !== crowd) { ruled = crowd; crowd.minds({ least: 0, begin: () => {}, of }); gun = armed(crowd, site.view, law.is, (what) => { if (what === "shot" || !law.leaves()) did(what, true); }); }
      if (own && world.get().ride !== own.ride) leave();
      last = pose;
      if (out) stock();
      if (minded()) law.step(dt, { here: here !== null, speed: pose.speed, riding: pose.ride !== null, robbed: [...robbed.keys()] }); else law.drop(dt);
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
