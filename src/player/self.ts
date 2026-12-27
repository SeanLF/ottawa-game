import { bytesOf } from "../packed/binary";
import * as THREE from "three";
import { AGAIN } from "../people/bodies";
import { emotes } from "../emotes";
import { type Mixer, mixer, type Sheet } from "../emotes/mixer.ts";
import { much, rows as moves } from "../emotes/rows.ts";
import { drawers as flights } from "../fly";
import { air } from "../fly/air";
import { canopy } from "../fly/canopy";
import { type Fly, flyers } from "../fly/flight.ts";
import { drawers } from "../rides";
import { HIGH } from "../rides/boot";
import { type Feet as Pair, type Shoes, shoes } from "../rides/shoes";
import type { About } from "../rides/board";
import type { Drawer } from "./cycle";
import { type Act, type Figure, figure } from "./figure";
import { gait, MOVES, type Name, pace, shown as steps, STEPS } from "./gait.ts";
import { rows, type Vehicle } from "./move.ts";
import { me as body } from "../core/core";
import { crouch, crouched, slopes } from "./crouch.ts";
import { icy } from "./glide.ts";
import { type Croucher, croucher, type Sheet as Bent } from "./croucher.ts";
import { spring } from "../fly/limbs.ts";
import { eyes, sways } from "./eyes.ts";
import { footing, wrap } from "../games/zombies/stance.ts";
import { type Aged, aged } from "./aged.ts";
import { chosen, tiny, years, young } from "../you/who";
import { loadSmall, loadTiny, type SmallBody, type TinyBody } from "./small-body.ts";
import { EYE, headless } from "./headless.ts";
import { hold } from "./hold";
import { leant } from "./lean.ts";
import { tumbling } from "../physics/city.ts";
import type { Thrown } from "../physics/fallen.ts";
import { jet } from "../planes/jet";
import { type Jumper, jumper, type Jumps } from "./jumper.ts";
import { type Mount, nameOf, taken } from "./taken.ts";
import type { Player } from "./player";
import { sits } from "./sits";
import { caped } from "../fly/caped.ts";
import { hauls } from "../events/tug/hauls.ts";
import { paddler } from "../water/paddler";
import { rowed } from "../water/rowed.ts";
import { type Curves, type Feet, FIRM, LOOSE, planted } from "./turns.ts";
import { offered } from "../seats/places.ts";
import { feet as soles } from "../sound/steps.ts";

const EMOTES = "me-emotes-1",
  CROUCH = "me-crouch-3",
  AGED = "me-elder-1",
  WARMS = 3,
  DEEP = 400,
  SOON = 4,
  NEAR = 1.0,
  OWN = 0.15,
  /** Flatter than this he lies, or is on his hands and knees. */ DOWN = 0.2,
  NOD = 16,
  FLAT = 1.5,
  THICK = 0.16,
  /** Further than this in one picture he was put somewhere. */ PUT = 3,
  /** From this part of the way down he lies, and holds a gun as he does on a ride. */ PRONE = 0.3,
  /** How far that body is tipped over forward for his arm: with the gun at his side, and with it pointing ahead. */ TIPPED =
    [Math.PI / 2, 0.6] as const;
const get = async (file: string): Promise<Response> => {
  const r = await fetch(`/models/folk/${file}`);
  if (!r.ok) throw new Error(`${file} ${r.status}`);
  return r;
};
const half = (file: string): Promise<Uint16Array> => bytesOf(`/models/folk/${file}`).then((b) => new Uint16Array(b));
const jumps = async (): Promise<{ made: Jumper; bones: string[] }> => {
  const [about, own, walks] = await Promise.all([
    get("me-jumps-1.json").then((r) => r.json() as Promise<Jumps>),
    half("me-jumps-1.bones"),
    half(`${MOVES}.bones`),
  ]);
  return { made: jumper(about, own, walks), bones: about.bones };
};
const bent = async (): Promise<Croucher> => {
  const [about, own] = await Promise.all([
    get(`${CROUCH}.json`).then((r) => r.json() as Promise<Bent>),
    half(`${CROUCH}.bones`),
  ]);
  return croucher(about, own);
};
/** His waves, bows and cartwheels. */
const aging = async (whole: THREE.Object3D): Promise<Aged> => {
  const [about, own] = await Promise.all([get(`${AGED}.json`).then((r) => r.json()), half(`${AGED}.bones`)]);
  return aged(about, own, whole);
};
const manners = async (feel: Figure["feel"]): Promise<Mixer> => {
  const [about, own] = await Promise.all([
      get(`${EMOTES}.json`).then((r) => r.json() as Promise<Sheet>),
      half(`${EMOTES}.bones`),
    ]),
    points = (all: number[][]): THREE.Vector3[] => all.map((p) => new THREE.Vector3(...p));
  feel.uHands.value = points(about.hands);
  feel.uThumbs.value = points(about.thumbs);
  emotes.travels(about.way);
  return mixer(about, own);
};
export const self = async (scene: THREE.Scene, player: Player) => {
  const {
      id,
      bones,
      frames,
      acts: table,
      turns: curves,
    } = await get(`${MOVES}.json`).then((r) => r.json() as Promise<About & { turns: Curves }>),
    floor = { value: 0 },
    me = await figure(id, bones, frames, floor, MOVES, false, true),
    all = me.whole,
    g = gait(),
    acts = table as Record<Name, Act>,
    up = new THREE.Vector3(0, 1, 0),
    over = new THREE.Quaternion(),
    across = new THREE.Vector3(),
    lean = spring(12, 0.65),
    tips = new THREE.Vector3(),
    made = new Map<string, Drawer | null>(),
    cold = new Map<Drawer, number>();
  const [skin, shade] = all.children as [THREE.Mesh, THREE.Mesh],
    joint = new THREE.Matrix4(),
    eye = new THREE.Vector3();
  let cuts: ReturnType<typeof headless> | null = null,
    head = -1,
    behind = false,
    /** Where his feet were to point, and where he was. */ aimed = 0,
    turn: Feet["turn"] = null,
    stood: { x: number; y: number } | null = null;
  const lies = { ahead: 0, aside: 0, aims: 0 },
    turned = new THREE.Quaternion(),
    LEFT = new THREE.Vector3(1, 0, 0),
    AHEAD = new THREE.Vector3(0, 0, 1),
    tipped = new THREE.Matrix4(),
    cell = new THREE.Matrix4();
  /** The same pose for a body that is tipped over, so that an arm made for somebody upright finds its place. */
  const tipsOver = (cells: Float32Array, by: number): void => {
    tipped.makeRotationX(-by);
    for (let o = 0; o < cells.length; o += 12) {
      const e = cell
        .set(
          cells[o],
          cells[o + 1],
          cells[o + 2],
          cells[o + 3],
          cells[o + 4],
          cells[o + 5],
          cells[o + 6],
          cells[o + 7],
          cells[o + 8],
          cells[o + 9],
          cells[o + 10],
          cells[o + 11],
          0,
          0,
          0,
          1,
        )
        .premultiply(tipped).elements;
      for (let row = 0; row < 3; row += 1) for (let c = 0; c < 4; c += 1) cells[o + row * 4 + c] = e[c * 4 + row];
    }
  };
  let nod = 0,
    faces = 0,
    went = { x: 0, y: 0 },
    soon = SOON,
    leaps: Jumper | null = null,
    mixes: Mixer | null = null,
    bends: Croucher | null = null,
    elder: Aged | null = null,
    ages = false,
    little: SmallBody | null = null,
    toddler: TinyBody | null = null,
    grows = false,
    totters = false,
    posed = false,
    high = false,
    flung: Thrown | null = null,
    /** The ice skates with covers on the blades, from the first time he leaves the ice in them. */ boots: Shoes | null =
      null,
    asked = false;
  const cloak = caped(scene, me);
  jumps()
    .then(({ made, bones }) => {
      leaps = made;
      cuts = headless(bones);
      head = bones.indexOf("head");
    })
    .catch((e) => {
      console.warn("he cannot jump", String(e));
    });
  manners(me.feel)
    .then((m) => {
      mixes = m;
    })
    .catch((e) => {
      console.warn("he cannot wave", String(e));
    });
  bent()
    .then((b) => {
      bends = b;
    })
    .catch((e) => {
      console.warn("he cannot crouch", String(e));
    });
  const keep =
    (name: string) =>
    (d: Drawer): void => {
      made.set(name, d);
      cold.set(d, WARMS);
    };
  /** What did not come is asked for once more a little later. */
  const again = (name: string): void => {
    setTimeout(() => {
      if (!made.get(name)) made.delete(name);
    }, AGAIN);
  };
  const fetched = (ride: Vehicle, other: Mount | null): Drawer | null => {
    const { draw } = rows[ride],
      name = other ? nameOf(other) : ride;
    if (!made.has(name)) {
      made.set(name, null);
      (
        drawers[draw]?.(scene, other ? { ...rows[ride], model: other.model } : rows[ride]) ??
        Promise.reject(new Error(`nobody draws ${draw}`))
      )
        .then(keep(name))
        .catch((e) => {
          console.warn(`no ${name}`, String(e));
          again(name);
        });
    }
    return made.get(name) ?? null;
  };
  const flew = (fly: Fly): Drawer | null => {
    const name = `fly ${fly}`;
    if (!made.has(name)) {
      made.set(name, null);
      flights[fly](scene, flyers[fly])
        .then(keep(name))
        .catch((e) => {
          console.warn(`no ${name}`, String(e));
          again(name);
        });
    }
    return made.get(name) ?? null;
  };
  const seated = (): Drawer | null => {
    if (!made.has("sits")) {
      made.set("sits", null);
      sits(scene, id, bones)
        .then(keep("sits"))
        .catch((e) => {
          console.warn("he cannot sit", String(e));
        });
    }
    return made.get("sits") ?? null;
  };
  const paddles = (): Drawer | null => {
    if (!made.has("paddles")) {
      made.set("paddles", null);
      paddler(scene)
        .then(keep("paddles"))
        .catch((e) => {
          console.warn("he has no paddle", String(e));
        });
    }
    return made.get("paddles") ?? null;
  };
  const hauling = (): Drawer | null => {
    if (!made.has("hauls")) {
      made.set("hauls", null);
      import("../events/tug/himself")
        .then((m) => m.hauler(scene))
        .then(keep("hauls"))
        .catch((e) => {
          console.warn("he cannot pull", String(e));
        });
    }
    return made.get("hauls") ?? null;
  };
  const laces = (): void => {
    if (asked) return;
    asked = true;
    get("me-skate.json")
      .then((r) => r.json() as Promise<{ feet: Pair }>)
      .then(({ feet }) => {
        boots = shoes(me, feet, false, floor, true);
      })
      .catch((e) => {
        console.warn("no boots beside the ice", String(e));
      });
  };
  const around = air(scene),
    chute = canopy(scene);
  all.name = "me";
  all.visible = false;
  scene.add(all);
  return (dt: number, outside: boolean): void => {
    const now = player.pose();
    cloak.gone();
    nod += (now.jolt - nod) * (1 - Math.exp(-NOD * dt));
    const p = { ...now, nod },
      /** He has the rope of a tug of war in his hands. */ pulls = hauls.now !== null && offered.within,
      seen = outside && p.known && p.far > NEAR,
      /** The basket is round him when he looks with his own eyes, and in flight he sees himself. */ within =
        !seen &&
        outside &&
        p.known &&
        (p.fly === "balloon" || p.fly === "arms" || pulls || (rowed.now !== null && offered.within)),
      sees = within && p.far < OWN ? p.eyes : null,
      other = taken.now?.ride === p.ride ? taken.now : null,
      comes = p.ride
        ? fetched(p.ride, other)
        : p.fly
          ? flew(p.fly)
          : pulls
            ? hauling()
            : p.sits
              ? rowed.now && offered.within
                ? paddles()
                : seated()
              : null,
      drawn = comes && cold.has(comes) ? null : comes,
      fell = p.lost && taken.now?.ride === p.lost.ride ? taken.now : null,
      slid = p.lost && outside ? fetched(p.lost.ride as Vehicle, fell) : null;
    if (soon > 0 && outside && (soon -= dt) <= 0) flew("arms");
    around(dt, p);
    chute(dt, p);
    if (offered.now) seated();
    if (jet.near.length) flew("jet");
    if (taken.near) fetched(taken.near.ride, taken.near);
    const arms = seen && p.ride && rows[p.ride].arms && !p.down ? hold.now : null;
    if (p.ride && hold.now) {
      hold.now.figure.whole.visible = false;
      hold.now.carry(0);
    }
    for (const draw of made.values()) {
      const left = draw && cold.get(draw);
      /** The first pictures of something new do not reach the screen, so it is drawn deep under the street before it takes over. */
      if (draw && left && p.known) {
        draw(dt, { ...p, z: p.z - DEEP });
        if (left > 1) cold.set(draw, left - 1);
        else {
          cold.delete(draw);
          if (draw !== comes) draw(dt, null);
        }
      } else if (draw && draw === slid && p.lost)
        draw(dt, {
          ...p,
          ...p.lost,
          lean: 0,
          ahead: Math.hypot(p.lost.vx, p.lost.vy),
          nod: 0,
          down: 0,
          trick: null,
          paint: fell?.paint,
          empty: p.lost,
        });
      else {
        hold.astride = draw === drawn ? arms : null;
        draw?.(
          dt,
          (seen || within) && draw === drawn
            ? { ...p, paint: other?.paint, within, sees, holds: hold.now !== null }
            : null,
        );
        hold.astride = null;
      }
    }
    const held = p.ride ? null : hold.now,
      shown = seen && !drawn,
      afoot = !p.ride && !p.fly && !p.sits && !p.flat,
      squat = crouched(),
      lower = squat.much > 0 && afoot && bends && leaps ? bends : null,
      prone = lower !== null && squat.lies > PRONE,
      /** What he has in his hands on his belly. */ grips = prone && held && !held.swings ? held : null;
    /** On foot he sees himself when he looks down: the same body without its head, and without its arms when what he holds has some of its own. */
    const own =
        !seen &&
        outside &&
        p.known &&
        p.far < OWN &&
        !hold.down &&
        !p.ride &&
        !p.fly &&
        !p.sits &&
        !pulls &&
        (!p.flat || (p.flung && tumbling.his.now()?.falls === false)) &&
        cuts
          ? p.eyes
          : null,
      /** Whoever is drawn in his place because he holds something; for his own eyes it is always himself. */ bears =
        own || prone ? null : held,
      whole = bears?.figure.whole ?? all;
    all.visible = (shown && (!held || prone)) || own !== null;
    shade.visible = !own;
    cuts?.(skin, own ? (p.flat > DOWN ? "limbs" : held && !(prone && !grips) ? "armless" : "headless") : "whole");
    if (hold.now) {
      hold.now.figure.whole.visible = shown && held !== null && !prone;
      if ((!shown || !held || prone) && !p.ride) hold.now.carry(0);
    }
    const crawls = own || grips ? body.look : p.face,
      feet = prone
        ? { to: crawls, back: p.speed > 0.1 && Math.cos(Math.atan2(p.goes.y, p.goes.x) - crawls) < -0.2 }
        : (bears?.feet?.({ look: body.look, way: p.face, speed: p.speed }) ??
          (own
            ? footing({ look: body.look, way: Math.atan2(p.goes.y, p.goes.x), speed: p.speed }, true, behind)
            : { to: bears?.aims() ? body.look : p.face, back: false }));
    behind = feet.back;
    const put = !stood || Math.hypot(p.x - stood.x, p.y - stood.y) > PUT,
      soft = Math.exp((prone ? -6 : -14) * dt);
    stood = { x: p.x, y: p.y };
    /** On a tram his feet turn with its floor. */
    if (afoot && !prone && !put && !p.air && !p.high && !offered.within && !emotes.outside() && g.now !== "go")
      ({ faces, turn } = planted({ faces, turn }, feet.to, bears && !bears.turns ? FIRM : LOOSE, !g.mix, curves, dt));
    else {
      turn = null;
      /** With something in his hands and for his own eyes he comes round softly; else he points where he goes, and only what was left over from standing fades. */
      const lag = put || !afoot ? 0 : wrap((bears || own || prone ? feet.to : aimed) - faces) * soft;
      faces = wrap(feet.to - lag);
    }
    aimed = feet.to;
    /** His steps wait while he is in the air, and go on with the foot he lands on. */
    const { size: tall, old } = years(),
      /** What his speed is for legs as long as his. */ quick = p.speed / tall;
    if (old && !ages) {
      ages = true;
      aging(all)
        .then((a) => {
          elder = a;
        })
        .catch((e: unknown) => {
          console.warn("he does not walk like an old man", String(e));
        });
    }
    if (young() && !grows) {
      grows = true;
      loadSmall(get, half)
        .then((s) => {
          little = s;
        })
        .catch((e: unknown) => {
          console.warn("a child cannot sit down", String(e));
        });
    }
    if (tiny() && !totters) {
      totters = true;
      loadTiny(get, half)
        .then((t) => {
          toddler = t;
        })
        .catch((e: unknown) => {
          console.warn("a toddler cannot waddle", String(e));
        });
    }
    if (!p.air) pace(g, acts, quick, p.high || p.ride !== null, dt, feet.back, STEPS.length - 1, turn);
    const goes = steps(g, acts),
      a = acts[goes.a],
      b = acts[goes.b];
    if (high && !p.air && leaps && a[3]) {
      g.phase = leaps.lands(a) / a[1];
      goes.x = g.phase * a[1];
      if (b[3]) goes.y = g.phase * b[1];
    }
    high = p.air !== null;
    const sway = sways(g);
    eyes.sway = { up: sway.up * squat.hand, left: sway.left * squat.hand };
    soles.now?.(
      dt,
      p.ride || p.fly || p.sits || p.flat
        ? "stand"
        : p.squat.slide
          ? "slide"
          : prone
            ? "crawl"
            : squat.down && lower
              ? "crouch"
              : goes.a,
      squat.down && lower ? lower.phase(prone) : ((old && afoot ? elder?.phase() : null) ?? goes.x / a[1]),
      p,
      1 + (crouch.loud.steps - 1) * squat.much,
    );
    const aside = body.look - faces;
    bears?.turns?.(Math.atan2(Math.sin(aside), Math.cos(aside)), body.tilt);
    const tip = bears?.aims() ? { x: 0, y: 0 } : leant(went, p.goes, dt);
    went = p.goes;
    const walk = { a, x: goes.x, b, y: goes.y, k: goes.k };
    if (p.flung !== flung && leaps) {
      flung = p.flung;
      const is = tumbling.his.now();
      if (flung)
        tumbling.his.begin(is ?? { x: p.x, y: p.y, z: p.z, face: faces }, is?.cells ?? leaps.stands(walk).cells, flung);
    }
    if (!shown && !own) {
      leaps?.still();
      lean.still();
      return;
    }
    lean.step(tips.set(tip.x, tip.y, 0), dt);
    const jumped = p.flat ? null : (leaps?.step(dt, p.air, quick, walk) ?? null),
      bent = old && afoot && !p.air && leaps ? elder : null,
      leapt =
        bent && leaps ? bent.step(dt, jumped ?? leaps.walks(walk), quick, feet.back, chosen().cane && !bears) : jumped,
      does = afoot && !bears ? emotes.now() : null,
      share = does ? much(does) : 0;
    const low =
      lower && leaps
        ? lower.step(dt, leapt ?? leaps.walks(walk), {
            much: squat.much,
            lies: squat.lies,
            slides: squat.slides,
            since: p.squat.slide?.t ?? crouch.slide.lasts,
            speed: quick,
            back: feet.back,
          })
        : leapt;
    const moved =
      does && share && mixes && leaps
        ? mixes(low ?? leaps.walks(walk), does, {
            aside: Math.atan2(Math.sin(aside), Math.cos(aside)),
            tilt: body.tilt,
            own: own !== null,
          })
        : low;
    const jump =
      (toddler && tiny() && afoot && leaps
        ? toddler(dt, moved ?? leaps.walks(walk), tall, p.speed, feet.back, p.air !== null, p)
        : little && young() && !tiny() && afoot && leaps
          ? little(dt, moved ?? leaps.walks(walk), tall, p)
          : null) ?? moved;
    if (does || posed) {
      const { shut, up: out, thumb } = moves[does?.id ?? "wave"];
      posed = does !== null;
      me.feel.uFists.value.set(...shut).multiplyScalar(share);
      me.feel.uUp.value.set(...out).multiplyScalar(Math.min(1, share * 2));
      me.feel.uThumb.value.set(...thumb).multiplyScalar(share);
    }
    (bears?.floor ?? floor).value = p.z - (p.air?.over ?? 0);
    if (p.laced) laces();
    const booted = p.laced && !bears && boots !== null;
    boots?.show(booted);
    whole.position.set(p.x, p.z - (jump?.sinks ?? 0) + (booted ? HIGH : 0), -p.y);
    whole.quaternion.setFromAxisAngle(up, faces + Math.PI / 2);
    const leans = Math.hypot(lean.at.x, lean.at.y);
    if (leans > 1e-4)
      whole.quaternion.premultiply(over.setFromAxisAngle(across.set(-lean.at.y / leans, 0, -lean.at.x / leans), leans));
    const along = icy.rides === null ? squat.lies : Math.max(squat.lies, squat.slides);
    if (along > 0 && afoot) {
      const even = 1 - Math.exp(-10 * dt),
        { ahead, aside } = body.indoors == null ? slopes(p.under, p.x, p.y, faces) : { ahead: 0, aside: 0 };
      lies.ahead += (ahead - lies.ahead) * even;
      lies.aside += (aside - lies.aside) * even;
      whole.quaternion
        .multiply(turned.setFromAxisAngle(LEFT, -Math.atan(lies.ahead) * along))
        .multiply(turned.setFromAxisAngle(AHEAD, Math.atan(lies.aside) * along));
    }
    const points = grips && !own && jump ? grips : null;
    if (points && jump) {
      lies.aims += ((points.aims() ? 1 : 0) - lies.aims) * (1 - Math.exp(-12 * dt));
      const by = TIPPED[0] + (TIPPED[1] - TIPPED[0]) * lies.aims;
      whole.quaternion.multiply(turned.setFromAxisAngle(LEFT, by));
      tipsOver(jump.cells, by);
    }
    const fallen = p.flung && leaps ? tumbling.his.now() : null;
    if (fallen && leaps) {
      whole.position.set(fallen.x, fallen.z, -fallen.y);
      whole.quaternion.setFromAxisAngle(up, fallen.face + Math.PI / 2);
      if (p.gets) faces = fallen.face;
      (bears?.figure ?? me).play(a, goes.x, b, goes.y, goes.k, { ...leaps.stands(walk), cells: fallen.cells });
    } else if (p.flat) {
      /** His head goes where he flies, so he turns over about the line across that way. */
      whole.quaternion.premultiply(
        over.setFromAxisAngle(across.set(Math.sin(p.way), 0, Math.cos(p.way)), -p.flat * FLAT),
      );
      whole.position.y += p.flat * THICK;
      (bears?.figure ?? me).play(acts.run, acts.run[1] * 0.3, acts.stand, g.at.stand, 1 - 0.75 * p.flat);
    } else {
      hold.astride = points;
      (bears?.figure ?? me).play(a, goes.x, b, goes.y, goes.k, jump);
      hold.astride = null;
    }
    elder?.leans(me, tall, bent !== null && !bears && squat.much < 0.5 && chosen().cane && !p.flung);
    bears?.carry(a[0] + (Math.floor(goes.x) % a[1]));
    if (booted) {
      whole.updateWorldMatrix(false, false);
      boots?.step();
    }
    if (!own && !p.flat && me.caped()) cloak.step(dt, p.goes, bears?.figure);
    if (!own) return;
    /** He stands on the ground, and his eyes are over where the camera is. */
    whole.updateWorldMatrix(false, false);
    eye.copy(EYE).applyMatrix4(me.joint(head, joint)).applyMatrix4(whole.matrixWorld).sub(own);
    whole.position.x -= eye.x;
    whole.position.z -= eye.z;
  };
};
