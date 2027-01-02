import * as THREE from "three";
import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { layers, world } from "../../../base/core/world-settings.ts";
import { resting } from "../../../base/drawing/idle-worker-pool.ts";
import { workerRest } from "../../../base/quality/settings.ts";
import { company } from "../../../life/people/instanced-people.ts";
import { day } from "../../street/daily-schedule/index.ts";
import { uBeach, uEdges } from "../distance/look.ts";
import { skies } from "../sky/live-sky.ts";
import rules from "./beach.json" with { type: "json" };
import { canvas, mesh, NET, type Shape, shapes } from "./net-and-towels.ts";
import type { Asked } from "./sand.worker.ts";
import { type Beach, type Sands, WIDE } from "./sand-areas.ts";
import { busy, type Plan, rally, strolling } from "./sunbather-layout.ts";

const NEAR = 1200,
  SEEN = 130,
  NETS = 260,
  MOST = 1100,
  SEAT = 0.45,
  HIGH = 1.87;
type Net = Sands["nets"][number];
export const beaches = async (
  scene: THREE.Scene,
  height: (x: number, y: number) => number | null,
  { beaches: all, nets }: Sands,
) => {
  const folk = await company(scene),
    forms = shapes(),
    made = Object.values(forms).flat(),
    size = made.reduce((a, g) => a + g.attributes.position.count, 0),
    bed = new THREE.BatchedMesh(MOST, size, 0, canvas()),
    ids = Object.fromEntries(
      Object.entries(forms).map(([k, list]) => [k, list.map((g) => bed.addGeometry(g))]),
    ) as Record<Shape, number[]>;
  const veil = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(NET.long, NET.deep).translate(0, NET.top - NET.deep / 2, 0),
    mesh(),
    24,
  );
  const topOf = (what: Shape): number =>
    Math.max(
      ...forms[what].map((g) => {
        g.computeBoundingBox();
        return g.boundingBox?.max.y ?? 0;
      }),
    );
  const tops = { parasol: topOf("parasol"), guard: topOf("guard"), poles: topOf("poles") };
  bed.name = "beach things";
  veil.name = "beach nets";
  bed.castShadow = bed.receiveShadow = true;
  bed.sortObjects = false;
  veil.count = 0;
  veil.visible = bed.visible = false;
  for (let k = 0; k < MOST; k += 1) bed.setVisibleAt(bed.addInstance(ids.ball[0]), false);
  scene.add(bed, veil);
  const work = resting(
    1,
    () => new Worker(new URL("./sand.worker.ts", import.meta.url), { type: "module" }),
    workerRest,
    (message) => message ?? "the sand worker did not load",
  );
  let near: Beach | null = null,
    plan: Plan | null = null,
    courts: Net[] = [],
    looked = { x: 1e9, y: 1e9 },
    share = -1,
    used = 0,
    posts: Topped<Post>[] = [],
    balls: number[] = [];
  const place = new THREE.Matrix4(),
    lean = new THREE.Matrix4(),
    up = new THREE.Vector3(0, 1, 0),
    tone = new THREE.Color(),
    white = new THREE.Color("#ffffff"),
    z = (x: number, y: number): number => height(x, y) ?? 0;
  const add = (what: Shape, x: number, y: number, face: number, dye: string | null, high = 1, tilt = 0): number => {
    place.makeRotationAxis(up, face + Math.PI / 2).setPosition(x, z(x, y), -y);
    if (tilt) place.multiply(lean.makeRotationX(tilt));
    if (high !== 1) place.multiply(lean.makeScale(1, high, 1));
    ids[what].forEach((g, k) => {
      if (used >= MOST) return;
      bed.setGeometryIdAt(used, g);
      bed.setMatrixAt(used, place);
      bed.setColorAt(used, k === 0 && dye ? tone.set(dye) : white);
      bed.setVisibleAt(used, true);
      used += 1;
    });
    return used - 1;
  };
  const lay = (b: number, dream: boolean): void => {
    const was = used,
      open = b > 0;
    used = 0;
    posts = [];
    balls = [];
    if (near && plan) {
      if (open)
        for (const g of plan.groups) {
          if (g.luck >= b) break;
          if (g.canvas !== null) {
            add("parasol", g.x, g.y, g.face, rules.canvas[g.canvas], g.high / 2.15, 0.1);
            posts.push({ x: g.x, y: g.y, r: 0.12, tall: (tops.parasol * g.high) / 2.15 });
          }
          for (const t of g.towels)
            add(
              t.who === "sits" ? "chair" : "towel",
              t.x,
              t.y,
              t.turn,
              (t.who === "sits" ? rules.canvas : rules.towels)[t.tone % rules.canvas.length],
            );
        }
      if (rules.months[String(world.get().month) as keyof typeof rules.months])
        for (const [x, y, turn] of near.chairs) {
          add("guard", x, y, turn, null);
          posts.push({ x, y, r: 0.95, tall: tops.guard });
        }
    }
    veil.count = 0;
    const month = world.get().month;
    if (month >= 5 && month <= 10)
      for (const [x, y, turn] of courts.slice(0, 24)) {
        add("poles", x, y, turn - Math.PI / 2, null);
        add("lines", x, y, turn - Math.PI / 2, dream ? "#e8dfc8" : "#3f6db0");
        veil.setMatrixAt(veil.count, place);
        veil.count += 1;
        for (const s of [-1, 1])
          posts.push({
            x: x + (Math.cos(turn) * s * (NET.long + 0.5)) / 2,
            y: y + (Math.sin(turn) * s * (NET.long + 0.5)) / 2,
            r: 0.09,
            tall: tops.poles,
          });
        balls.push(add("ball", x, y, 0, null));
      }
    for (let k = used; k < was; k += 1) bed.setVisibleAt(k, false);
    veil.instanceMatrix.needsUpdate = true;
    veil.visible = veil.count > 0;
    if (veil.visible) veil.computeBoundingSphere();
    bed.visible = used > 0;
    bed.computeBoundingSphere();
  };
  const seek = (): void => {
    if (Math.hypot(me.x - looked.x, me.y - looked.y) < 25) return;
    looked = { x: me.x, y: me.y };
    const next = all.reduce<Beach | null>((a, b) => {
        const far = Math.hypot(b.x - me.x, b.y - me.y);
        return far < NEAR && (!a || far < Math.hypot(a.x - me.x, a.y - me.y)) ? b : a;
      }, null),
      close = nets.filter(([x, y]) => Math.hypot(x - me.x, y - me.y) < NETS);
    if (close.length !== courts.length || close.some((n, k) => n !== courts[k])) {
      courts = close;
      share = -1;
    }
    if (next === near) return;
    near = next;
    share = -1;
    plan = null;
    uBeach.value.w = 0;
    if (!near) return;
    const { x, y } = near;
    void sand({
      beach: near,
      around: all.filter((b) => Math.abs(b.x - x) < WIDE && Math.abs(b.y - y) < WIDE),
      x0: Math.round(x) - WIDE / 2,
      y0: Math.round(y) - WIDE / 2,
      taken: [
        ...near.chairs.map(([cx, cy]) => ({ x: cx, y: cy, r: 2.5 })),
        ...nets.filter(([cx, cy]) => Math.hypot(cx - x, cy - y) < WIDE).map(([cx, cy]) => ({ x: cx, y: cy, r: 9.5 })),
      ],
    });
  };
  type Sand = { x: number; y: number; x0: number; y0: number; map: Uint8Array<ArrayBuffer>; plan: Plan };
  const sand = async (asked: Asked): Promise<void> => {
    const data = await work<Sand | string>(asked);
    if (typeof data === "string") console.warn("no beach", data);
    else if (data === null) {
      near = null;
      looked = { x: 1e9, y: 1e9 };
    } else laid(data);
  };
  const laid = (data: Sand): void => {
    if (near?.x !== data.x || near.y !== data.y) return;
    const map = new THREE.DataTexture(data.map, WIDE, WIDE, THREE.RGFormat);
    Object.assign(map, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      unpackAlignment: 1,
      needsUpdate: true,
    });
    uEdges.value.dispose();
    uEdges.value = map;
    uBeach.value.set(data.x0, data.y0, WIDE, 1);
    plan = data.plan;
    share = -1;
  };
  const act = (kind: number, name: string, seed: number, fast = 1): number[] => {
    const [first, count, fps] = folk.all[kind].acts[name] ?? folk.all[kind].acts.stand;
    return [first, count, fps * fast, (seed % 97) * 1.7];
  };
  const kindOf = (id: string): number => folk.all.findIndex((k) => k.id === id),
    bathers = Object.entries(rules.bathers)
      .map(([id, whole]) => ({ kind: kindOf(id), whole: whole > 0 }))
      .filter((b) => b.kind >= 0),
    dressed = rules.dressed.map(kindOf).filter((k) => k >= 0),
    suits = rules.suits.map((c) => Number.parseInt(c.slice(1), 16));
  const bather = (seed: number, grown: boolean): { kind: number; suit: ReturnType<typeof folk.swimsuit> } => {
    const list = grown ? bathers.filter((b) => b.kind < folk.grown) : bathers,
      { kind, whole } = list[seed % list.length];
    return { kind, suit: folk.swimsuit(suits[(seed >> 4) % suits.length], whole) };
  };
  const who = (seed: number): number => dressed[seed % dressed.length],
    upright = (
      kind: number,
      x: number,
      y: number,
      up1: number,
      face: number,
      size1: number,
      how: number[],
      seed: number,
      suit: ReturnType<typeof folk.swimsuit>,
    ): void => {
      place
        .makeRotationAxis(up, face + Math.PI / 2)
        .setPosition(x, up1, -y)
        .multiply(lean.makeScale(size1, size1, size1));
      folk.set(kind, x, y, place, how, seed, false, 0, 0, suit);
    },
    tall = (seed: number): number => 0.94 + 0.1 * ((seed % 13) / 12),
    seen = (x: number, y: number): boolean => Math.hypot(x - me.x, y - me.y) < SEEN;
  const lie = (x: number, y: number, face: number, seed: number): void => {
    const { kind, suit } = bather(seed, true),
      high = folk.all[kind].tall * tall(seed),
      front = seed % 3 === 0,
      s = (front ? -0.5 : 0.5) * high;
    place
      .makeRotationAxis(up, face + Math.PI / 2)
      .setPosition(x + Math.cos(face) * s, z(x, y) + 0.15, -(y + Math.sin(face) * s))
      .multiply(lean.makeRotationX(front ? Math.PI / 2 : -Math.PI / 2))
      .multiply(lean.makeScale(tall(seed), tall(seed), tall(seed)));
    folk.set(kind, x, y, place, act(kind, "stand", seed, 0.4), seed, false, 0, 0, suit);
  };
  const people = (b: number, now: number): void => {
    folk.begin();
    const { month, hour } = world.get(),
      swim = month >= rules.swimming[0] && month <= rules.swimming[1];
    if (near && plan && b > 0) {
      for (const g of plan.groups) {
        if (g.luck >= b) break;
        if (seen(g.x, g.y))
          for (const t of g.towels)
            if (t.who === "lies") lie(t.x, t.y, t.turn, t.seed);
            else if (t.who === "sits")
              if (t.seed % 3 === 0) {
                const kind = who(t.seed);
                folk.put(kind, t.x, t.y, z(t.x, t.y) - 0.03, t.turn, tall(t.seed), act(kind, "sit", t.seed), t.seed);
              } else {
                const { kind, suit } = bather(t.seed, true);
                upright(
                  kind,
                  t.x,
                  t.y,
                  z(t.x, t.y) - 0.03,
                  t.turn,
                  tall(t.seed),
                  act(kind, "sit", t.seed),
                  t.seed,
                  suit,
                );
              }
      }
      if (swim)
        for (const s of plan.swimmers) {
          if (s.luck >= b) break;
          if (seen(s.x, s.y)) {
            const { kind, suit } = bather(s.seed, s.deep > 0.7);
            upright(
              kind,
              s.x,
              s.y,
              z(s.x, s.y) - s.deep - 0.025 * Math.sin(now * 1.2 + s.seed),
              s.face + 0.25 * Math.sin(now * 0.23 + s.seed),
              tall(s.seed),
              act(kind, s.seed % 2 ? "talk" : "hear", s.seed),
              s.seed,
              suit,
            );
          }
        }
      for (const s of plan.strolls) {
        if (s.luck >= b) break;
        const at = strolling(s, now);
        if (seen(at.x, at.y)) {
          const { kind, suit } = bather(s.seed, true),
            walk = folk.all[kind].acts.walk;
          upright(
            kind,
            at.x,
            at.y,
            z(at.x, at.y),
            at.face,
            tall(s.seed),
            [walk[0], walk[1], (walk[2] * s.pace) / walk[3], s.seed % 25],
            s.seed,
            suit,
          );
        }
      }
      if (hour >= rules.guard[0] && hour < rules.guard[1])
        for (const [x, y, turn] of near.chairs)
          if (seen(x, y)) {
            const seed = Math.abs(Math.round(x * 7 + y)) % 4096,
              kind = kindOf("Male_Adult_06");
            folk.put(kind, x, y, z(x, y) + HIGH - SEAT, turn, 1, act(kind, "sit", seed), seed);
          }
    }
    courts.slice(0, 24).forEach(([x, y, turn], n) => {
      const at = balls[n],
        on = b > 0.12 + 0.13 * (n % 5) && seen(x, y);
      if (at === undefined) return;
      bed.setVisibleAt(at, on);
      if (!on) return;
      const {
          ball: [across, along, high],
          players,
        } = rally(Math.abs(x + y), now + n * 0.6),
        c = Math.cos(turn),
        s = Math.sin(turn),
        to = (a: number, l: number): [number, number] => [x - s * a + c * l, y + c * a + s * l],
        [bx, by] = to(across, along);
      bed.setMatrixAt(at, place.makeTranslation(bx, z(x, y) + high, -by));
      players.forEach((p, k) => {
        const [px, py] = to(p.across, p.along),
          seed = (Math.abs(Math.round(x * 3 + y)) + k * 131) % 4096,
          { kind, suit } = bather(seed, true);
        upright(
          kind,
          px,
          py,
          z(px, py),
          Math.atan2(by - py, bx - px),
          tall(seed),
          act(kind, "hear", seed, 1.6),
          seed,
          suit,
        );
      });
    });
  };
  const step = (now: number): void => {
    seek();
    const { month, hour } = world.get(),
      d = day(),
      b = past() ? 0 : Math.round(busy(month, hour, d.kind !== "work", skies().rain) * 40) / 40,
      key = b + month * 10 + (me.dream ? 500 : 0);
    if (key !== share) {
      share = key;
      lay(b, Boolean(me.dream));
    }
    if ((near || courts.length) && me.lift < 90 && layers().people) people(b, now);
  };
  return {
    step,
    changed: () => `${share} ${near?.name ?? ""}`,
    posts: (x: number, y: number, room: number): Topped<Post>[] =>
      posts.filter((p) => Math.abs(p.x - x) < room + p.r && Math.abs(p.y - y) < room + p.r),
    near: () => near?.name ?? null,
    all,
  };
};
