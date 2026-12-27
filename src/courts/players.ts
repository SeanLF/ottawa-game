import * as THREE from "three";
import { company } from "../people/bodies";
import { offer, see, show } from "../chrome/view";
import { input } from "../core/controls";
import { lots, me, patch, uni } from "../core/core";
import { hash } from "../green/chance";
import { happen } from "../core/happens.ts";
import type { Grab } from "../player/hands";
import { banks, offered } from "../seats/places.ts";
import { BENCH } from "../water/ice";
import { layers, world as settings } from "../core/world";
import type { Made } from "./build";
import rules from "./courts.json";
import { paddle, racket } from "./gear";
import { hand } from "./hand";
import type { Sport } from "./marks";
import { pock } from "./pock";
import {
  advance,
  ballAt,
  type Contact,
  joins,
  match,
  type Match,
  share,
  stanceOf,
  type Swing,
  swings,
  type Three,
} from "./rally";
import { aimOf, frameOf, onto, spot, type Yard } from "./yards";

type Held = [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number];
type Table = Record<
  string,
  { rackets: Record<string, Held[]>; swings: Record<Swing, { frame: number; path: [number, number][] }> }
>;
interface Body {
  kind: number;
  size: number;
  seed: number;
  sort: string;
}
interface Game {
  sport: Sport;
  m: Match;
  team: Body[];
  t: number;
  heard: number;
}
interface Open {
  games: (Game | null)[];
  sitting: ((Body & { act: number[] }) | null)[];
  hour: number;
  month: number;
}
interface Place {
  yard: Yard;
  k: number;
  u: number;
  v: number;
}
export interface Stage {
  camera: THREE.Camera;
  seize: (to: Grab | null) => void;
  speed: () => number;
}
const LESSON = "tennis-1";
const play = rules.play,
  SIZE = [0.96, 1.03],
  HEADS = play.most + 4,
  SMALL = 0.05,
  TOLD = 9;
/** The people on the courts near the player: two or four at a net, and some who watch from the bench. */
export const players = async (scene: THREE.Scene, rain: () => number, stage: Stage) => {
  const [folk, table] = await Promise.all([
    company(scene),
    fetch(`/models/folk/${LESSON}-rackets.json`).then((r) => {
      if (!r.ok) throw new Error(`${LESSON}-rackets ${r.status}`);
      return r.json() as Promise<Table>;
    }),
  ]);
  await folk.learn(LESSON);
  const chance = lots(4401),
    sound = pock(),
    all = new Map<Yard, Open>(),
    sporty = play.who.map((id) => folk.list.findIndex((k) => k.id === id)).filter((k) => k >= 0),
    deck: number[] = [];
  const wood = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), "racket", "", "", "", {
      color_fragment: "ploughed = 1.0;",
    }),
    many = (name: string, g: THREE.BufferGeometry, m: THREE.Material, room: number) => {
      const mesh = new THREE.InstancedMesh(g, m, room);
      Object.assign(mesh, { name, frustumCulled: false, count: 0, visible: false });
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      return mesh;
    };
  const gear = { tennis: many("rackets", racket(), wood, HEADS), pickleball: many("paddles", paddle(), wood, HEADS) },
    felt = (tone: number[]) => {
      const color = new THREE.Color().setRGB(tone[0] / 255, tone[1] / 255, tone[2] / 255, THREE.SRGBColorSpace);
      return patch(
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.12, roughness: 0.9 }),
        "court-ball",
        "",
        "",
        "",
        { color_fragment: "ploughed = 1.0;" },
      );
    };
  const balls = {
      tennis: many("tennis balls", new THREE.SphereGeometry(play.tennis.ball, 12, 8), felt(play.tennis.tone), 48),
      pickleball: many(
        "pickleballs",
        new THREE.SphereGeometry(play.pickleball.ball, 12, 8),
        felt(play.pickleball.tone),
        48,
      ),
    },
    dark = many(
      "ball shadows",
      new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x0a0d0c,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
      24,
    ),
    meshes = [...Object.values(gear), ...Object.values(balls), dark];
  const mine = hand(scene, { tennis: gear.tennis.geometry, pickleball: gear.pickleball.geometry }, wood);
  const root = new THREE.Matrix4(),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    size = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    next = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    one = new THREE.Vector3(1, 1, 1);
  const deal = (): number => {
    if (!deck.length)
      deck.push(
        ...sporty
          .map((k) => [k, chance()])
          .sort((a, b) => a[1] - b[1])
          .map(([k]) => k),
      );
    return deck.pop() as number;
  };
  const body = (kind = deal()): Body => ({
    kind,
    size: SIZE[0] + (SIZE[1] - SIZE[0]) * chance(),
    seed: Math.floor(chance() * 4096),
    sort: folk.list[kind].id.replace(/_\d+$/, ""),
  });
  const contact = ({ sort, size: big }: Body, how: Swing, head: number): Contact => {
    const { frame, path } = table[sort].swings[how],
      [x, y, z, ...q] = table[sort].rackets[how][frame],
      [, , fps] = folk.list[sporty[0]].acts[`tennis-${how}`];
    at.set(0, head, 0).applyQuaternion(turn.set(q[0], q[1], q[2], q[3]));
    return {
      frame,
      frames: path.length,
      fps,
      at: [(x + at.x) * big, (y + at.y) * big, (z + at.z) * big],
      path: path.map(([a, b]) => [a * big, b * big]),
    };
  };
  const begin = (yard: Yard, k: number, t: number): Game => {
    const { sport } = yard.courts[k],
      {
        size: [long, wide],
        net,
      } = rules.sports[sport],
      own = play[sport],
      four = chance() < own.four,
      team = Array.from({ length: four ? 4 : 2 }, () => body()),
      room = 3;
    const m = match(
      {
        long,
        wide: sport === "tennis" && !four ? 8.23 : wide,
        net: net.post,
        ends: long / 2 + 5,
        sides: wide / 2 + room,
      },
      own,
      play,
      team.map((b) => ({ forehand: contact(b, "forehand", own.head), backhand: contact(b, "backhand", own.head) })),
      chance,
      t,
    );
    return { sport, m, team, t, heard: t };
  };
  const wanted = (yard: Yard, k: number, hour: number, month: number): boolean => {
    const much = share(play, month, hour, uni.uNight.value, yard.light, rain()),
      slot = Math.floor(hour / 1.5);
    return hash(yard.ring[0][0] + k * 3.7 + slot * 11.3, yard.ring[0][1] + month) < much || (k === 0 && much > 0.25);
  };
  const enter = (yard: Yard, made: Made, hour: number, month: number, old?: Open): Open => {
    const games = yard.courts.map((_, k) =>
        wanted(yard, k, hour, month) ? (old?.games[k] ?? begin(yard, k, 0)) : null,
      ),
      busy = games.some(Boolean);
    return {
      games,
      hour,
      month,
      sitting:
        old && busy === old.games.some(Boolean)
          ? old.sitting
          : made.seats.map(() => {
              if (!busy || chance() > play.sit) return null;
              const b = body(),
                [first, count, fps] = folk.list[b.kind].acts.sit;
              return { ...b, act: [first, count, fps, chance() * count] };
            }),
    };
  };
  const put = (m: THREE.InstancedMesh, matrix: THREE.Matrix4): void => {
    if (m.count >= m.instanceMatrix.count) return;
    m.setMatrixAt(m.count, matrix);
    m.count += 1;
  };
  const ball = (yard: Yard, k: number, sport: Sport, [u, v, h]: Three, z: number, flies: boolean): void => {
    const [x, y] = spot(yard.courts[k], u, v),
      far = Math.hypot(x - me.x, y - me.y, me.lift),
      big = Math.max(1, Math.min(2.6, far * SMALL));
    put(balls[sport], place.compose(at.set(x, z + h, -y), turn.identity(), size.setScalar(big)));
    if (flies && far < 60)
      put(
        dark,
        place.compose(
          at.set(x, z + 0.012, -y),
          turn.identity(),
          size.setScalar(play[sport].ball * big * (1.3 + h * 0.25)),
        ),
      );
  };
  let here: Place | null = null,
    on: {
      yard: Yard;
      k: number;
      side: 1 | -1;
      since: number;
      before: ReturnType<typeof settings.get>["camera"];
    } | null = null,
    told = "",
    scored = [0, 0];
  const gameOn = (): Game | null => (on ? (all.get(on.yard)?.games[on.k] ?? null) : null);
  const where = (): Place | null => {
    if (me.lift > 1.2 || me.indoors || settings.get().ride !== "walk") return null;
    for (const [yard, open] of all)
      for (const [k, court] of yard.courts.entries()) {
        const {
            size: [long, wide],
          } = rules.sports[court.sport],
          [u, v] = onto(court, me.x, me.y);
        if (open.games[k] && Math.abs(u) > 0.4 && Math.abs(u) < long / 2 + 5 && Math.abs(v) < wide / 2 + 1.4)
          return { yard, k, u, v };
      }
    return null;
  };
  const strike = (): void => {
    const g = gameOn();
    if (!on || !g || !here || mine.busy()) return;
    const court = on.yard.courts[on.k],
      aim = aimOf(court, [here.u, here.v], me.look, rules.sports[court.sport].size[0]),
      hit = swings(g.m, g.t, aim, chance),
      ball = ballAt(g.m, g.t),
      left = ball && (ball[1] - here.v) * -on.side > 0.1;
    mine.swing(hit?.how ?? (left ? "backhand" : "forehand"), hit ? hit.at - g.t : 0.14);
  };
  const leave = (): void => {
    const open = on && all.get(on.yard);
    if (on && open) open.games[on.k] = begin(on.yard, on.k, 0);
    if (on && settings.get().camera !== on.before) settings.set({ camera: on.before });
    on = null;
    stage.seize(null);
    input.layer("tennis", false);
    show("game", null);
  };
  const enters = ({ yard, k, u, v }: Place): void => {
    const g = all.get(yard)?.games[k];
    if (!g) return;
    on = { yard, k, side: u < 0 ? -1 : 1, since: g.t, before: settings.get().camera };
    g.team = g.m.players.flatMap((p, n) => (p.side === (on?.side ?? 1) ? [] : [g.team[n]]));
    joins(g.m, on.side, [u, v], g.t);
    mine.take(g.sport);
    scored = [0, 0];
    settings.set({ camera: "eyes" });
    input.layer("tennis", true);
    stage.seize({
      press: (button) => {
        if (button === 0) strike();
      },
      release: () => {},
      calm: () => 1,
    });
    show("told", false);
    told = "";
  };
  input.on("use", () => {
    if (on) leave();
    else if (here && !see("game")) enters(here);
    else return false;
    return true;
  });
  input.on("strike", strike);
  const follow = (): void => {
    const was = here;
    here = where();
    if (!on) {
      if (here && !see("game") && (was?.yard !== here.yard || was.k !== here.k) && !offered.seated)
        offer("arms", `Play ${here.yard.courts[here.k].sport}`);
      return;
    }
    const g = gameOn(),
      you = g?.m.players.find((p) => p.you);
    if (!g || !you || !here || here.yard !== on.yard || here.k !== on.k || here.u < 0 !== on.side < 0) {
      leave();
      return;
    }
    you.home = [here.u, here.v];
    const { you: mineWon, they } = g.m.won,
      line = g.t - on.since < TOLD ? "{strike} or a click hits the ball. Look where it should go." : "",
      now = `${mineWon} ${they} ${line}`;
    if (mineWon > scored[0]) happen("point", `${g.sport} won`);
    if (they > scored[1]) happen("point", `${g.sport} lost`);
    scored = [mineWon, they];
    if (now !== told) {
      told = now;
      show("game", {
        counts: [
          { says: "You", value: mineWon },
          { says: "Partner", value: they },
        ],
        sight: "off",
        hits: 0,
        hurts: 0,
        line,
        again: false,
      });
    }
  };
  let shown: readonly { yard: Yard; made: Made }[] = [];
  banks.set("courts", {
    near: () => shown.flatMap(({ made }) => made.seats.map((s) => ({ ...s, z: s.z + BENCH }))),
    sat: () => shown.flatMap(({ yard, made }) => made.seats.filter((_, k) => all.get(yard)?.sitting[k])),
  });
  const watched = (x: number, y: number): boolean => {
    const far = Math.hypot(x - me.x, y - me.y);
    return far < 75 && (far < 12 || ((x - me.x) * Math.cos(me.look) + (y - me.y) * Math.sin(me.look)) / far > 0.3);
  };
  return (yards: { yard: Yard; x: number; y: number; made: Made }[], dt: number): void => {
    for (const m of meshes) m.count = 0;
    const { hour, month } = settings.get();
    shown = yards;
    follow();
    if (layers().people && me.lift < 90 && !me.indoors) {
      let left = play.most;
      for (const { yard, x, y, made } of [...yards].sort(
        (a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y),
      )) {
        if (Math.hypot(x - me.x, y - me.y) > rules.people) {
          all.delete(yard);
          continue;
        }
        let open = all.get(yard);
        if (
          !open ||
          open.month !== month ||
          Math.abs(open.hour - hour) > 0.6 ||
          (Math.floor(open.hour / 1.5) !== Math.floor(hour / 1.5) && !watched(x, y) && on?.yard !== yard) ||
          (rain() > play.wet && open.games.some(Boolean))
        ) {
          open = enter(yard, made, hour, month, open);
          all.set(yard, open);
        }
        const { games, sitting } = open;
        games.forEach((g, k) => {
          if (!g || left < g.team.length) return;
          const court = yard.courts[k],
            z = made.level(court.at[0], court.at[1]),
            { turn: way } = frameOf(court);
          left -= g.team.length;
          g.t += Math.min(dt, 0.1);
          advance(g.m, g.t, chance);
          g.m.players.forEach((p, n) => {
            if (p.you) return;
            const s = stanceOf(p, g.t),
              b = g.team[n],
              [px, py] = spot(court, ...s.at),
              face = way + (p.side < 0 ? 0 : Math.PI),
              low = made.level(px, py),
              [first, frames] = folk.list[b.kind].acts[`tennis-${s.act}`],
              rows = table[b.sort].rackets[s.act],
              i = Math.floor(s.k),
              part = s.k - i,
              q = rows[i % frames],
              r = rows[(i + 1) % frames];
            folk.put(b.kind, px, py, low, face, b.size, [first, frames, 0, s.k], b.seed);
            root.compose(at.set(px, low, -py), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(b.size));
            place
              .compose(
                at.set(q[0] + (r[0] - q[0]) * part, q[1] + (r[1] - q[1]) * part, q[2] + (r[2] - q[2]) * part),
                turn.set(q[3], q[4], q[5], q[6]).slerp(next.set(r[3], r[4], r[5], r[6]), part),
                one,
              )
              .premultiply(root);
            put(gear[g.sport], place);
          });
          const now = ballAt(g.m, g.t);
          if (now) ball(yard, k, g.sport, now, z, true);
          for (const l of g.m.lying) if (l.since <= g.t) ball(yard, k, g.sport, l.at, z, false);
          for (const arc of g.m.arcs)
            if (arc.from > g.heard && arc.from <= g.t && !arc.roll && Math.abs(arc.go[2]) > 0.8) {
              const [ax, ay] = spot(court, arc.at[0], arc.at[1]),
                ground = arc.at[2] < 0.1;
              sound(ax, ay, ground ? "ground" : g.sport === "tennis" ? "strings" : "paddle");
            }
          g.heard = g.t;
        });
        made.seats.forEach((s, k) => {
          const b = sitting[k];
          if (b) folk.put(b.kind, s.x, s.y, s.z, s.face, b.size, b.act, b.seed);
        });
      }
    }
    mine.step(stage.camera, dt, on !== null, stage.speed());
    for (const m of meshes) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = m.visible;
    }
  };
};
