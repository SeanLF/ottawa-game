import * as THREE from "three";
import type { Module } from "..";
import { me, patch, uni } from "../../core";
import type { Order, Person } from "../../folk";
import { headingTo } from "../../people/steer";
import type { Post } from "../../room";
import type { Body, Triple } from "../zombies/gun.ts";
import { aimed, spread, type Team } from "./flight.ts";
import { marker, mask } from "./kit";
import type { Mount } from "./poses.ts";
import { clear, cover, fresh, type Mind, next, type Spot, type Ways } from "./squad.ts";
import type { splats } from "./splats";

type Stage = Parameters<Module["start"]>[0];
type Row = [marker: Mount | null, head: Mount, trunk: Mount];
export interface Rules extends Ways { each: number; starts: number; band: number[]; pace: number; every: number[]; miss: number; settles: number; speed: number; tones: readonly number[]; lost: number }
export interface Player { p: Person; team: Team; mind: Mind; foe: (Spot & { z: number; me: boolean }) | null; sees: boolean; heading: number; looks: number; shoots: number; stuck: number; at: Spot; sort: string; skull: { at: Triple; size: Triple }; tip: THREE.Vector3; worn: { cell: number; since: number; back: boolean } | null }
export interface Mark extends Body { who: Player }
const LESSON = "paintball-1", BODIES = [["Male_Adult_10", "Female_Adult_12", "Male_Adult_02"], ["Male_Adult_05", "Female_Adult_09", "Male_Adult_08"]], SUIT = "coat-3", DARK = 0x1c1f22, SHOES = 0x1c1a19, PIECES = 5, THINK = 0.2, THERE = 0.8, REACH = 48, CHEST = 1.15, TIP = new THREE.Vector3(0, 0.052, 0.5), LOW = 0.7, TRUNK = 0.02;
const get = async <T,>(file: string): Promise<T> => { const r = await fetch(`/models/folk/${file}.json`); if (!r.ok) throw new Error(`${file} ${r.status}`); return r.json() as Promise<T>; };
export const players = async (stage: Stage, scene: THREE.Scene, rules: Rules) => {
  const crowd = stage.crowd(), wall = (x: number, y: number): boolean => stage.view?.wall(x, y) ?? false, free = (x: number, y: number): boolean => stage.free(x, y);
  const [held, seats, ...ids] = await Promise.all([get<Record<string, Record<string, Row[]>>>(`${LESSON}-gear`), get<{ people: Record<string, { skull: { at: Triple; size: Triple } }> }>("seats"), ...BODIES.flatMap((team, k) => team.map((body) => crowd.hire(body, SUIT, { cut: "puffer", wear: [rules.tones[k], DARK, SHOES, PIECES] })))]);
  await crowd.learn(LESSON);
  const on = new Map<Person, Player>(), most = rules.each * 2, plain = (key: string, rough: number) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, side: THREE.DoubleSide }), key, "", "", "", { color_fragment: "ploughed = 1.0;" });
  const many = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => { const mesh = new THREE.InstancedMesh(g, m, most); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); Object.assign(mesh, { name, frustumCulled: false, count: 0, visible: false }); scene.add(mesh); return mesh; };
  const guns = many(marker(), plain("paint-marker", 0.45), "paint-markers"), masks = many(mask(), plain("paint-mask", 0.3), "paint-masks");
  const root = new THREE.Matrix4(), one = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion(), other = new THREE.Quaternion(), to = new THREE.Vector3();
  let sent = 0;
  const spotFor = (team: Team, look: number): Spot | null => {
    for (let k = 0; k < 40; k += 1) {
      const far = team ? rules.starts * (0.75 + 0.5 * Math.random()) : 5 + Math.random() * 9, a = look + (team ? (Math.random() - 0.5) * 2.2 : Math.PI * (0.5 + Math.random())), x = me.x + Math.cos(a) * far, y = me.y + Math.sin(a) * far;
      if ([[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([i, j]) => free(x + i, y + j)) && ![...on.values()].some(({ p }) => Math.hypot(p.x - x, p.y - y) < 2)) return { x, y };
    }
    return null;
  };
  const enter = (team: Team): void => {
    const spot = spotFor(team, me.look);
    if (!spot) return;
    const own = BODIES[team], k = sent % own.length, face = team ? Math.atan2(me.y - spot.y, me.x - spot.x) : me.look, p = crowd.alight(ids[team * own.length + k], { ...spot, z: stage.ground(spot.x, spot.y), face }, "player");
    sent += 1;
    if (!p) return;
    on.set(p, { p, team, mind: fresh(uni.uT.value), foe: null, sees: false, heading: face, looks: Math.random() * THINK, shoots: 0, stuck: 0, at: spot, sort: own[k].replace(/_\d+$/, ""), skull: seats.people[own[k]].skull, tip: new THREE.Vector3(spot.x, 1.4, -spot.y), worn: null });
  };
  const busy = (b: Player): boolean => b.mind.does !== "out" && uni.uT.value >= b.mind.safe;
  const look = (b: Player, you: (Spot & { z: number }) | null): void => {
    const { p } = b, foes = [...[...on.values()].filter((o) => o.team !== b.team && o.mind.does !== "out").map((o) => ({ x: o.p.x, y: o.p.y, z: o.p.z + CHEST * o.p.size * (o.mind.does === "hides" ? LOW : 1), me: false })), ...(b.team && you ? [{ ...you, z: you.z + CHEST, me: true }] : [])].map((f) => ({ f, far: Math.hypot(f.x - p.x, f.y - p.y) })).sort((a, c) => a.far - c.far), seen = foes.find(({ f, far }) => far < REACH && clear(p, f, wall));
    b.sees = !!seen;
    b.foe = seen?.f ?? foes[0]?.f ?? null;
  };
  const goalOf = (b: Player): Spot | null => {
    const { p, foe } = b, [near, far] = rules.band;
    if (!foe) return null;
    const gap = Math.hypot(foe.x - p.x, foe.y - p.y), way = Math.atan2(foe.y - p.y, foe.x - p.x);
    if (gap < far + 8) { const spot = cover(p, foe, stage.posts(p.x, p.y, 15) as readonly Post[], [...on.values()].flatMap((o) => (o !== b && o.mind.goal ? [o.mind.goal] : [])), rules.band, free); if (spot) return spot; }
    const turns = gap > far ? [0, 0.5, -0.5, 1, -1] : gap < near ? [Math.PI, 2.4, -2.4] : [1.4, -1.4, 0.8, -0.8, 2.2, -2.2].sort(() => Math.random() - 0.5);
    for (const by of turns) { const x = p.x + Math.cos(way + by) * 9, y = p.y + Math.sin(way + by) * 9; if (free(x, y) && clear(p, { x, y }, (a, c) => !free(a, c))) return { x, y }; }
    return null;
  };
  /** Moves the plans of all players on; `shot` sends a ball from somebody's marker. */
  const begin = (dt: number, you: (Spot & { z: number }) | null, plays: boolean, shot: (from: Triple, way: Triple, b: Player) => void): void => {
    const t = uni.uT.value, there = new Set(crowd.people);
    for (const p of on.keys()) if (!there.has(p)) on.delete(p);
    for (const team of [0, 1] as const) if ([...on.values()].filter((b) => b.team === team).length < rules.each - (team ? 0 : 1)) enter(team);
    for (const b of on.values()) {
      const { p } = b, was = b.mind;
      if (Math.hypot(p.x - me.x, p.y - me.y) > rules.lost) { const spot = spotFor(b.team, me.look); if (spot) { Object.assign(p, spot); b.mind = fresh(t); } }
      if ((b.looks -= dt) < 0) { b.looks = THINK; look(b, you); const moved = Math.hypot(p.x - b.at.x, p.y - b.at.y); b.stuck = was.does === "runs" && moved < 0.15 ? b.stuck + THINK : 0; b.at = { x: p.x, y: p.y }; }
      if (!plays) continue;
      const { goal } = was;
      b.mind = next(was, { t, sees: b.sees, there: !!goal && Math.hypot(goal.x - p.x, goal.y - p.y) < THERE, stuck: b.stuck > 0.9, hit: false, roll: Math.random() }, rules);
      if (b.mind.does !== was.does) { b.stuck = 0; if (was.does === "out") b.worn = null; if (b.mind.does === "aims") b.shoots = t + rules.settles; }
      if (b.mind.does === "runs" && !b.mind.goal && b.foe) b.mind = { ...b.mind, goal: goalOf(b), until: t + rules.runs };
      if (b.mind.does === "aims" && b.sees && b.foe && t > b.shoots) {
        const from: Triple = [b.tip.x, -b.tip.z, b.tip.y], way = aimed(from, [b.foe.x, b.foe.y, b.foe.z], rules.speed), off = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.6 * rules.miss;
        b.shoots = t + rules.every[0] + (rules.every[1] - rules.every[0]) * Math.random();
        if (way) shot(from, spread(way, off(), off() * 0.7), b);
      }
    }
  };
  const order = (p: Person, over: Team | null): Order | null => {
    const b = on.get(p);
    if (!b) return null;
    const { does, since, goal } = b.mind, t = uni.uT.value, keep = true, foeWay = b.foe ? Math.atan2(b.foe.y - p.y, b.foe.x - p.x) : p.face, facing = (a: number): [number, number] => [Math.cos(a), Math.sin(a)];
    if (over !== null) return { act: over === b.team ? "paint-cheer" : "paint-stand", pace: 0.02, to: facing(Math.atan2(me.y - p.y, me.x - p.x)), keep };
    if (does === "out") { const away = headingTo(p.x, p.y, foeWay + Math.PI, b.heading, free); if (away !== null) b.heading = away; return { act: "paint-out", pace: t - since < 0.5 || away === null ? 0.02 : 1.3, to: facing(b.heading), keep }; }
    if (does === "hides") return { act: "paint-hide", pace: 0.02, to: facing(foeWay), keep };
    if (does === "aims" || !goal) return { act: does === "aims" ? "paint-aim" : "paint-stand", pace: 0.02, to: facing(foeWay), keep };
    b.heading = headingTo(p.x, p.y, Math.atan2(goal.y - p.y, goal.x - p.x), b.heading, free) ?? b.heading;
    return { act: "paint-run", pace: rules.pace, to: facing(b.heading), keep };
  };
  const mounted = (rows: Row[], k: 0 | 1 | 2, f: number, into: THREE.Matrix4, place?: Triple, scale?: Triple): boolean => {
    const i = Math.floor(f), part = f - i, a = rows[i % rows.length][k], c = rows[(i + 1) % rows.length][k];
    if (!a || !c) return false;
    turn.set(a[3], a[4], a[5], a[6]).slerp(other.set(c[3], c[4], c[5], c[6]), part);
    at.set(a[0], a[1], a[2]).lerp(to.set(c[0], c[1], c[2]), part);
    if (place) at.add(to.set(...place).applyQuaternion(turn));
    into.compose(at, turn, scale ? size.set(...scale) : size.set(1, 1, 1));
    return true;
  };
  /** Puts marker, mask and paint on everybody, after the crowd has moved. */
  const placed = (paint: ReturnType<typeof splats>): void => {
    const coats: Parameters<typeof paint.wears>[0][number][] = [];
    let g = 0, h = 0;
    for (const b of on.values()) {
      const { p } = b, act = crowd.parts.get(p)?.told?.act, rows = act ? held[b.sort][act] : undefined;
      if (!rows) continue;
      const f = uni.uT.value * p.act[2] + p.act[3];
      root.compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size));
      if (mounted(rows, 0, f, one)) { guns.setMatrixAt(g, one.premultiply(root)); b.tip.copy(TIP).applyMatrix4(one); g += 1; }
      if (mounted(rows, 1, f, one, b.skull.at, b.skull.size)) { masks.setMatrixAt(h, one.premultiply(root)); h += 1; }
      if (b.worn && mounted(rows, 2, f, one, [0, 0, TRUNK])) { const place = one.clone().premultiply(root); if (b.worn.back) place.multiply(new THREE.Matrix4().makeRotationY(Math.PI)); coats.push({ place, team: 1 - b.team, cell: b.worn.cell, since: b.worn.since }); }
    }
    for (const [mesh, n] of [[guns, g], [masks, h]] as const) { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; }
    paint.wears(coats);
  };
  return {
    begin, order, placed, all: [guns, masks],
    list: (): Player[] => [...on.values()],
    is: (p: Person): boolean => on.has(p),
    marks: (team: Team): Mark[] => [...on.values()].filter((b) => b.team === team && busy(b)).map((b) => { const low = b.mind.does === "hides"; return { x: b.p.x, y: b.p.y, z: b.p.z, face: b.p.face, size: b.p.size * (low ? LOW : 1), wide: low ? 1.35 : 1, lean: 0.05, who: b }; }),
    hit: (b: Player, way: Triple): void => { b.mind = next(b.mind, { t: uni.uT.value, sees: true, there: false, stuck: false, hit: true, roll: 0 }, rules); b.heading = b.p.face; b.worn = { cell: Math.floor(Math.random() * 4), since: uni.uT.value, back: way[0] * Math.cos(b.p.face) + way[1] * Math.sin(b.p.face) > 0 }; },
    stow: (): void => { for (const p of on.keys()) { const k = crowd.people.indexOf(p); if (k >= 0) crowd.people.splice(k, 1); } on.clear(); for (const mesh of [guns, masks]) { scene.remove(mesh); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); } },
  };
};
