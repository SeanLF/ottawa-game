import * as T from "three";
import { company } from "../../bodies";
import { ask, still } from "../../core";
import { happen } from "../../happens.ts";
import doorSize from "../../inside/doors.json";
import { openOf, outOf, sideOf, spotOf } from "../../inside/lanes";
import { WORN } from "../../people/clothes";
import uniforms from "../../taking/drivers.json";
import { purse } from "../../purse";
import { money } from "../../purse/rules.ts";
import { world } from "../../world";
import type { Board } from "../board";
import type { Module } from "../index";
import { sounds } from "../sounds";
import { birdModel, dispose, flash, tray } from "./props";
import { type Bird, exposure, finished, nextBird, objective, sees, type Step, trial } from "./rules";

const KEY = "goose best";
const TITLE = "Goose on the Loose", CLOSED = "Hey! We're closed!", LINE = "The goose declined to comment.";
const INTRO = [
  "Find the goose. Feed it: it follows whoever has fries.",
  "Lead it to the doors on Rideau Street.",
  "Two guards walk about with flashlights. Stay out of the light.",
];
type Place = { x: number; y: number; z: number; level: number | null };
const far = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.y - b.y);
const stamp = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export const start: Module["start"] = async (site, _row, signal) => {
  const hall = site.mall?.();
  if (!hall || !site.view) throw new Error("Rideau Centre is unavailable");
  const { scene, walk, plan } = hall, outdoor = site.view.scene;
  const doors = plan.doors.filter((d) => d.to === "Rideau Street");
  const [x, y, level] = trial.bird, at = (x: number, y: number, level: number): Place => ({ x, y, z: walk.story(level).floor, level });
  const spawn = at(x, y, level), dining = plan.stories.find((s) => s.court?.settings.some(({ id }) => id === "duo"));
  const food = dining?.court?.settings.find(({ id }) => id === "duo");
  if (!doors.length || !food || !dining) throw new Error("The goose needs a food court and a Rideau Street door");
  const fries = at(food.x, food.y, dining.level), player = site.pose();
  const distance = (door: (typeof doors)[number], point: { x: number; y: number }) => Math.hypot(door.at[0] - point.x, door.at[1] - point.y);
  const streetDoor = doors.find((d) => distance(d, player) < trial.offer);
  const door = streetDoor ?? doors.reduce((a, b) => distance(a, spawn) < distance(b, spawn) ? a : b);
  const atDoor = (out: number): Place => {
    const [x, y] = spotOf(door, 0, out);
    return out > doorSize.front ? { x, y, z: door.street, level: null } : at(x, y, door.level);
  };
  const empty: Board = { sight: "off", counts: [], hits: 0, hurts: 0, line: "", again: false };
  const [bird, draw] = await Promise.all([birdModel(), company(scene, true)]);
  const { bodies, coat, second, leather } = uniforms.clothes.guard;
  const hex = (v: string) => Number.parseInt(v.slice(1), 16);
  const kinds = bodies.slice(0, 2).map((id) => draw.all.findIndex((body) => body.id === id));
  const wear: [number, number, number, number] = [hex(coat), hex(second), hex(leather), WORN.boots];
  const matrix = new T.Matrix4();
  if (signal?.aborted) { dispose(bird.scene); return { stop: () => {}, step: () => {} }; }

  const lamps = trial.loops.map(() => flash(trial.beam, trial.angle)), plate = tray(), noise = sounds();
  const fill = new T.HemisphereLight(0xffe1b0, 0xb89875, 0.42);
  scene.add(bird.scene, plate, fill, ...lamps);
  plate.position.set(fries.x, fries.z + 0.78, -fries.y);
  const guard = (loop: (typeof trial.loops)[number], level: number) => ({
    ...at(...loop[0], level), level, loop, next: 1, face: Math.atan2(loop[1][1] - loop[0][1], loop[1][0] - loop[0][0]), attention: null as Place | null, until: 0, seen: 0,
  });
  const guards = trial.loops.map((loop, k) => guard(loop, k === 0 ? door.level : level));
  const before = world.get(), stop = () => world.set({ game: "none" });
  let shortcut = still ? Number(ask.get("gooseStep")) : 0;
  let clock = 0, seen = 0, step: Step = 1, hasFries = false, fed = false, mode: "intro" | "play" | "escort" | "retry" | "end" = shortcut ? "play" : "intro";
  let mood: Bird = { mood: "waiting", until: 0 }, goose = { ...spawn }, face = 0, gait = 0, honked = -Infinity, nextHonk = 1, nextBrowse = trial.browseEvery;
  let crossed = false, escortAt = 0, escortFrom: Place | null = null, bound = false, trail: Place[] = [];
  let walkingFrom: Place[] = [], lastFrame = -Infinity, restored = false;
  const night = () => { hall.afterHours?.(true); world.set({ hour: trial.hour, ride: "walk" }); };
  const restore = () => {
    if (restored) return;
    restored = true;
    hall.afterHours?.(false);
    world.set({ hour: before.hour, now: before.now });
  };
  const dock = (spot: Place, look: number, hold = false) => {
    site.docks({ ...spot, look });
    bound = hold;
    if (!hold) site.docks(null);
  };
  const to = (place: Place, goal: Place) => Math.atan2(goal.y - place.y, goal.x - place.x);
  const doorLook = Math.atan2(door.out[1], door.out[0]);
  const startStep = () => {
    crossed = false;
    trail = [];
    walkingFrom = [];
    mood = { mood: step === 3 ? "following" : "waiting", until: 0 };
    goose = shortcut === 3 ? atDoor(-door.run - 2) : { ...spawn };
    if (step === 1 && shortcut) {
      const here = at(fries.x - 1.7, fries.y + 2.2, dining.level);
      dock(here, to(here, fries));
    } else if (shortcut === 3) {
      dock(atDoor(-door.run - 4), doorLook);
    } else if (step > 1) {
      const here = at(spawn.x - 3, spawn.y - 1, level);
      dock(here, to(here, goose));
    } else {
      dock(atDoor(-door.run - 2.6), doorLook + Math.PI, mode === "intro");
    }
    guards.forEach((g) => Object.assign(g, guard(g.loop, g.level)));
    if (step === 3 && !shortcut) {
      goose = at(spawn.x + 2, spawn.y + 1, level);
    }
    shortcut = 0;
    honked = -Infinity;
    nextHonk = clock + 1;
    nextBrowse = clock + trial.browseEvery;
  };
  if (shortcut === 2 || shortcut === 3) { hasFries = true; fed = shortcut === 3; }
  step = objective(hasFries, fed);
  night();
  startStep();

  const show = (p?: Place) => {
    const task = { says: trial.says[step - 1], time: stamp(clock), leave: stop };
    const dot = p && step > 1 && goose.level !== null && far(p, goose) < trial.map ? { ...goose, level: goose.level } : undefined;
    if (mode === "intro") site.board({ ...empty, again: true, intro: { title: TITLE, lines: INTRO, done: stop } });
    else if (mode === "escort") site.board({ ...empty, line: CLOSED, dims: clock - escortAt > trial.escort * 0.65 });
    else if (mode === "retry") site.board({ ...empty, task, again: true, line: "Please try the door again." });
    else if (mode === "play") site.board({ ...empty, task, dot });
  };
  show();
  const again = () => {
    if (mode === "end") { stop(); return; }
    if (mode !== "intro" && mode !== "retry") return;
    mode = "play";
    if (bound) { site.docks(null); bound = false; }
    startStep();
    show();
  };
  const win = () => {
    mode = "end";
    const event = { what: "over", kind: "goose won", much: clock } as const;
    const last = Number(localStorage.getItem(KEY)), best = last > 0 ? Math.min(last, clock) : clock;
    localStorage.setItem(KEY, String(best));
    purse.trade({ sum: trial.reward, says: "Goose escorted" });
    happen(event.what, event.kind, event.much);
    restore();
    site.board({ ...empty, again: true, end: { title: "Goose escorted", note: LINE, extra: !seen && clock < trial.bonus ? "The guards kept their coffee warm." : undefined, done: stop, facts: [
      { says: "Time", value: stamp(clock) }, { says: "Best time", value: stamp(best) },
      { says: "Seen by the guards", value: String(seen) }, { says: "Reward", value: money(trial.reward) },
    ] } });
  };
  const clear = (a: Place, b: Place, height: number) => {
    const distance = far(a, b);
    return distance < 0.3 || walk.meet([a.x, a.y, a.z + height], [(b.x - a.x) / distance, (b.y - a.y) / distance, (b.z - a.z) / distance], distance)?.kind !== "wall";
  };
  const crossing = (a: Place, b: Place) => doors.some((d) =>
    a.level === d.level && b.level === null && outOf(d, a.x, a.y) < doorSize.front &&
    outOf(d, b.x, b.y) >= doorSize.front && Math.abs(sideOf(d, b.x, b.y)) < openOf(d));
  let past: Place | null = null;
  const honk = (p: Place, scared: boolean) => {
    honked = clock;
    nextHonk = clock + trial.honkEvery;
    const right = new T.Vector3().setFromMatrixColumn(site.view!.camera.matrixWorld, 0);
    const left = -((goose.x - p.x) * right.x - (goose.y - p.y) * right.z) / Math.max(1, far(p, goose));
    noise.honk({ left, far: Math.hypot(far(p, goose), p.z - goose.z), reach: 15 });
    if (!scared) return;
    const g = guards.reduce((a, b) => Math.hypot(far(b, goose), 3 * (b.z - goose.z)) < Math.hypot(far(a, goose), 3 * (a.z - goose.z)) ? b : a);
    g.attention = { ...goose };
    g.until = clock + trial.listen;
  };
  const travel = (a: Place, b: Place, speed: number, dt: number): Place => {
    const length = far(a, b), share = length ? Math.min(1, dt * speed / length) : 1;
    return { x: T.MathUtils.lerp(a.x, b.x, share), y: T.MathUtils.lerp(a.y, b.y, share), z: T.MathUtils.lerp(a.z, b.z, share), level: share === 1 ? b.level : a.level };
  };
  const render = (dt: number, moved = 0) => {
    if (goose.level === null && bird.scene.parent !== outdoor) outdoor.add(bird.scene);
    bird.scene.position.set(goose.x, goose.z, -goose.y);
    bird.scene.rotation.y = face + Math.PI / 2;
    gait = moved ? gait + moved * 5.6 : 0;
    bird.animate(clock, gait, mood.mood, clock - honked < 0.45, dt);
    draw.begin();
    guards.forEach((g, k) => {
      const kind = kinds[k], { acts } = draw.all[kind];
      const [first, count, fps, speed] = acts.walk;
      matrix.makeRotationY(g.face + Math.PI / 2).setPosition(g.x, g.z, -g.y);
      draw.set(kind, g.x, g.y, matrix, [first, count, fps * trial.patrol / speed, k * 13], 0, false, 0, 0, wear, false);
      lamps[k].position.set(g.x + Math.cos(g.face) * 0.24, g.z + 1.22, -g.y - Math.sin(g.face) * 0.24);
      lamps[k].rotation.y = g.face + Math.PI / 2;
      const ahead = walk.meet([g.x, g.y, g.z + 1.22], [Math.cos(g.face), Math.sin(g.face), 0], trial.beam);
      lamps[k].scale.z = (ahead?.t ?? trial.beam) / trial.beam;
    });
    plate.visible = !hasFries;
  };

  return {
    again,
    step: (dt, live) => {
      if (mode === "end") return;
      const p = { ...site.pose(), level: site.floorLevel?.() ?? null };
      if (mode === "intro" || mode === "retry" || !live || !hall.ready()) { render(dt); return; }
      clock += dt;
      if (mode === "escort") {
        if (clock - escortAt >= trial.escort) {
          mode = "retry";
          dock(atDoor(doorSize.front + 1.3), doorLook + Math.PI);
        } else if (escortFrom && walkingFrom.length > 1) {
          const goal = walkingFrom.at(-2)!;
          escortFrom = travel(escortFrom, goal, trial.patrol, dt);
          dock(escortFrom, to(escortFrom, goal), true);
          if (far(escortFrom, goal) < 0.04) walkingFrom.pop();
        }
        show();
        render(dt);
        return;
      }
      if (p.level !== null && (!walkingFrom.length || far(p, walkingFrom.at(-1)!) >= trial.trail)) walkingFrom.push(p);
      if (past && crossing(past, p)) crossed = true;
      if (p.level !== null) crossed = false;
      past = p;
      const near = Math.abs(p.z - goose.z) < 1.35 && clear(goose, p, 0.55) ? far(p, goose) : Infinity;
      if (!hasFries && p.level === dining.level && far(p, fries) < trial.reach) hasFries = true;
      const was = mood.mood, browse = clock >= nextBrowse && near < trial.startle;
      mood = nextBird(mood, clock, near, p.speed, !!p.air, hasFries, browse);
      if (mood.mood === "eating") fed = true;
      step = objective(hasFries, fed);
      if (mood.mood === "browsing") nextBrowse = clock + trial.browseEvery;
      if (was !== "fleeing" && mood.mood === "fleeing") { trail = []; honk(p, true); }
      else if (clock >= nextHonk && near > trial.reach && step < 3) honk(p, false);

      const from = goose;
      if (mood.mood === "fleeing") {
        const away = to(p, goose);
        for (const turn of [0, 0.8, -0.8, 1.6, -1.6]) {
          const heading = away + turn, x = goose.x + Math.cos(heading) * dt * trial.run, y = goose.y + Math.sin(heading) * dt * trial.run;
          const z = walk.ground(x, y, goose.z);
          if (z === null || Math.abs(z - goose.z) > 0.3) continue;
          goose = { ...goose, x, y, z };
          face = heading;
          break;
        }
      } else if (mood.mood === "following" && (p.level !== null || crossed)) {
        const last = trail.at(-1);
        if (!last || far(p, last) >= trial.trail || p.level !== last.level) trail.push(p);
        const goal = trail[0];
        if (goal && (trail.length > 2 || far(goose, goal) > trial.gap || crossed)) {
          if (far(goose, goal) < 0.08 && Math.abs(goal.z - goose.z) > 1.35) goose = { ...goal };
          else { face = to(goose, goal); goose = travel(goose, goal, trial.walk, dt); }
          if (far(goose, goal) < 0.04) trail.shift();
        }
      } else if (near < trial.reach && mood.mood === "eating") face = to(goose, p);

      if (finished(step, crossed && p.level === null, goose.level === null)) { render(dt, far(from, goose)); win(); return; }
      guards.forEach((g) => {
        const patrol = at(...g.loop[g.next], g.level), watch = g.attention && clock < g.until ? g.attention : null;
        const investigates = watch?.level === g.level && clear(g, watch, 1.22);
        const goal = investigates ? watch : patrol;
        const close = far(g, goal) < 0.28;
        if (!investigates && close) g.next = (g.next + 1) % g.loop.length;
        const heading = to(g, watch ?? goal), turn = Math.atan2(Math.sin(heading - g.face), Math.cos(heading - g.face));
        g.face += turn * Math.min(1, dt * 5);
        if (!close) Object.assign(g, travel(g, goal, trial.patrol, dt));
        const lit = sees(p.x - g.x, p.y - g.y, g.face, site.howLow?.() ?? 0, p.level === g.level && Math.abs(p.z - g.z) < 1.4, clear(g, p, 1.22));
        g.seen = exposure(g.seen, dt, lit);
      });
      if (guards.some((g) => g.seen >= trial.caught)) {
        seen += 1;
        mode = "escort";
        escortAt = clock;
        escortFrom = p;
        dock(p, to(p, walkingFrom.at(-2) ?? atDoor(0)), true);
        show(p);
      }
      if (clock - lastFrame > 0.16) { lastFrame = clock; show(p); }
      render(dt, far(from, goose));
    },
    stop: () => {
      if (bound) site.docks(null);
      restore();
      draw.begin();
      noise.stop();
      for (const o of [bird.scene, plate, ...lamps]) dispose(o);
      fill.removeFromParent();
    },
  };
};
