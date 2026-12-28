import type { Node } from "three/webgpu";
import { texture, uniform, uniformArray } from "three/tsl";
import { bonesIn } from "../draw/blocks/pose.ts";
import { features } from "../people/expression.ts";
import { personSurface } from "../people/person-surface.ts";
import { closed, playerPose, tucked } from "./figure-pose.ts";
import { moves } from "../draw/blocks/moves.ts";
import { bytesOf } from "../packed/binary";
import { dressed as feasted } from "../you/feast.ts";
import * as THREE from "three";
import { sunWay, uni } from "../core/core";
import { MINE } from "../people/mine";
import { crowdDay } from "../events/mass/areas";
import { RED } from "../events/guests";
import { BARE, captain, chillOf, coated, CUTS, olden, oldWear, rimOf, tee, wearOf, WORN } from "../people/clothes";
import { puts } from "../people/fine.ts";
import { type Met, type Mood, moodOf } from "../people/mood.ts";
import { past } from "../core/past";
import { kit } from "../shops/kit.ts";
import { type Suit, suited } from "../shops/rules.ts";
import { skies } from "../sky/skies";
import { world } from "../core/world";
import { type Build, buildFor } from "../you/fitted.ts";
import { headOf, leaves, lends } from "../people/heads.ts";
import { type Look, library, lookOf } from "../you/look.ts";
import { chosen, chosenKey } from "../you/who";
import { hold } from "./hold";
import type { Jumped } from "./jumper.ts";

export type Act = readonly [first: number, count: number, fps: number, speed: number];
export { MINE };
export const dark = () =>
  new THREE.ShadowMaterial({
    color: 0x0b1420,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
  });
const clean = "#include <color_fragment>\nploughed = 1.0;";
const laid =
  "vec4 there = modelMatrix * vec4(transformed, 1.0); float up = max(0.0, there.y - uFloor); there.xz -= uSun.xz / uSun.y * up; there.y = uFloor + 0.035; transformed = (inverse(modelMatrix) * there).xyz;";
export const dress = <M extends THREE.Material>(
  material: M,
  flat: boolean,
  more: Record<string, THREE.IUniform>,
  _posed: boolean,
): M => {
  material.customProgramCacheKey = () => `self${flat}falsefalsefalse`;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSeason: uni.uSeason, uNight: uni.uNight, uSun: { value: sunWay } }, more);
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", clean);
    if (flat) {
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uSun; uniform float uFloor;")
        .replace("#include <begin_vertex>", `vec3 transformed = position;${laid}`);
      s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
    }
  };
  return material;
};
export const HEAD = 8;
const posed = (
  table: Uint16Array,
  bones: number,
  bone: number,
  { x: first, y: count, z: at }: THREE.Vector3,
  share: number,
  into: Float64Array,
): void => {
  const low = Math.floor(at),
    k = at - low;
  for (const [frame, part] of [
    [first + (low % count), 1 - k],
    [first + ((low + 1) % count), k],
  ] as const)
    if (part)
      for (let q = 0, o = (frame * bones + bone) * 12; q < 12; q += 1)
        into[q] += THREE.DataUtils.fromHalfFloat(table[o + q]) * part * share;
};
export const figure = async (
  id: string,
  bones: number,
  frames: number,
  _floor: THREE.IUniform<number>,
  poses: string | Uint16Array = id,
  helmeted = false,
  free = false,
  indoors = false,
  sized: "here" | "ride" | "real" = "here",
) => {
  const mine = id === MINE.body,
    bodyFor = (): string => (mine ? chosenKey() : id),
    dressed = (): Promise<Look> => (mine ? lookOf(chosen()) : library(id));
  const first = bodyFor();
  let [body, table] = await Promise.all([
    dressed(),
    typeof poses === "string" ? bytesOf(`/models/folk/${poses.includes(".") ? poses : `${poses}.bones`}`) : poses,
  ]);
  const live = table instanceof Uint16Array,
    wide = bones * 12,
    own = (): Uint16Array => {
      const all = new Uint16Array((frames + 1) * wide);
      all.set(new Uint16Array(table as ArrayBuffer).subarray(0, frames * wide));
      return all;
    },
    cells = live ? table : own(),
    mixed = new Float32Array(wide),
    before = new THREE.Vector2(),
    feel = {
      uShod: uniform(0),
      uFists: uniform(new THREE.Vector2()),
      uUp: uniform(new THREE.Vector2()),
      uPoint: uniform(0),
      uThumb: uniform(new THREE.Vector2()),
      uThumbs: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
      uGust: uniform(new THREE.Vector2()),
      uHands: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
    },
    hands = uniformArray(feel.uHands.value, "vec3"),
    tips = uniformArray(feel.uThumbs.value, "vec3"),
    skull = uniform(new THREE.Vector3()),
    size = new THREE.Vector3(),
    crown = new THREE.Vector3(),
    twelve = new Float64Array(12),
    rows = new THREE.DataTexture(cells, bones * 3, live ? frames : frames + 1, THREE.RGBAFormat, THREE.HalfFloatType),
    tableNode = bonesIn(rows),
    one = uniform(new THREE.Vector3(0, 1, 0)),
    two = uniform(new THREE.Vector3(0, 1, 0)),
    mix = uniform(0),
    height = uniform(new THREE.Vector3(1, 1, 1)),
    wear = uniform(new THREE.Vector4()),
    cut = uniform(CUTS.indexOf(body.row.cut as (typeof CUTS)[number])),
    map = texture(body.map),
    cutOf = (name: string): number => CUTS.indexOf(name as (typeof CUTS)[number]);
  let drawn = cells,
    palms = feel.uHands.value,
    thumbs = feel.uThumbs.value,
    asked = first;
  let build: Build | null = null;
  const tall = height.value,
    tell = (first: number, count: number, holds: boolean): void => {
      if (build) build.rewrite(cells, drawn, first, count, holds);
      rows.needsUpdate = true;
    };
  const fills = (): void => {
    build = buildFor(
      body.bones,
      body.tall,
      sized === "real",
      !body.shape || sized === "here" ? (body.shape ?? null) : { ...body.shape, legs: 1, arms: 1 },
    );
    tall.set(body.slim, 1, body.slim).multiplyScalar(sized === "here" ? body.tall : 1);
    drawn = build ? (drawn === cells ? new Uint16Array(cells.length) : drawn) : cells;
    rows.image.data = drawn;
    skull.value.set(...body.skull);
    size.fromArray(body.size);
    crown.copy(skull.value);
    if (build) crown.applyMatrix4(back.copy(build.shiftOf(HEAD)).invert());
    hands.array = build?.handsOf(palms) ?? palms;
    tips.array = build?.handsOf(thumbs) ?? thumbs;
    tell(0, frames, !free);
  };
  const back = new THREE.Matrix4(),
    shrinks = new THREE.Matrix4(),
    head = headOf(true),
    faces = (): void => {
      head.uOval.value = body.whole ? 0 : 1;
      if (body.fine) lends(body.face, head);
    };
  fills();
  faces();
  const adjust = (p: Node<"vec3">, normal: Node<"vec3">) => {
      const { rest, n } = closed(p, normal, {
        fists: feel.uFists,
        up: feel.uUp,
        point: feel.uPoint,
        thumb: feel.uThumb,
        front: (i) => hands.element(i) as unknown as Node<"vec3">,
        tips: (i) => tips.element(i) as unknown as Node<"vec3">,
      });
      return { p: tucked(rest, feel.uShod), n };
    },
    form = {
      map,
      wear,
      skull,
      cut,
      head,
      adjust,
      pose: (p: Node<"vec3">, n: Node<"vec3">, _garb: Node<"float">, _puff: Node<"float">, hair: Node<"bool">) =>
        playerPose(p, n, { bones: tableNode, one, two, share: mix, tall: height, gust: feel.uGust, skull, hair }),
    },
    skinned = moves(new THREE.Mesh(body.summer, personSurface("player", form))),
    whole = new THREE.Group();
  skinned.receiveShadow = true;
  skinned.frustumCulled = false;
  whole.add(skinned, new THREE.Object3D());
  const mien = { mood: uniform(new THREE.Vector4()), mien: uniform(new THREE.Vector4()) },
    mood: Mood = { lids: 0, mouth: 0, jaw: 0, round: 0, brow: 0, aside: 0, up: 0 },
    detail = features(head.fine, mien.mood, mien.mien),
    fine = new THREE.Mesh(new THREE.BufferGeometry(), personSurface("player face", { ...form, detail }));
  let pieces = 0,
    met: Met | null = null;
  moves(fine);
  fine.receiveShadow = true;
  fine.frustumCulled = false;
  const dons = (on: number): void => {
    pieces = on;
    wear.value.w = on + (fine.parent ? BARE : 0);
  };
  const masks = (): void => {
    const his = body;
    fine.removeFromParent();
    dons(pieces);
    his.fine?.().then(
      (f) => {
        if (his !== body) return;
        puts(head.fine, f);
        fine.geometry = f.geometry;
        skinned.add(fine);
        dons(pieces);
      },
      (e: unknown) => {
        console.warn("his face stays coarse", String(e));
      },
    );
  };
  masks();
  let cold = -1,
    era = false,
    armed = false,
    suit: Suit | null = null,
    feast = false,
    heroic = false;
  const weather = (): void => {
    const { month } = world.get(),
      now = indoors ? 0 : chillOf(month, skies().snow),
      { costume } = body,
      then = past() && !indoors && !costume,
      bought = then || indoors ? null : costume ? kit.lent() : kit.suit();
    const party = mine && feasted(crowdDay(), world.get().who.costume);
    if (now === cold && era === then && bought === suit && party === feast) return;
    feast = party;
    cold = now;
    suit = bought;
    era = then;
    const his = body,
      { person, row, summer } = his,
      old = era ? olden(person, row, now) : null,
      was = era;
    const own = bought ? null : costume;
    const put = (g: THREE.BufferGeometry): void => {
      if (now !== cold || was !== era || bought !== suit || his !== body) return;
      const [coat, accent, leather, on] = party
        ? heroic
          ? captain(RED)
          : tee(RED, true, true)
        : own
          ? own.wear
          : old
            ? oldWear(person, row, now, MINE.own)
            : bought
              ? suited(wearOf(row, now, MINE.own), bought)
              : wearOf(row, now, MINE.own);
      const nextCut = cutOf(party || (own && !own.model) ? row.cut : (own?.cut ?? old?.cut ?? bought?.cut ?? row.cut));
      cut.value = nextCut;
      wear.value.set(coat, accent, leather, 0);
      dons(helmeted ? on & ~WORN.hat : on);
      head.fine.uBrow.value.set(
        his.size[0],
        his.size[1],
        his.size[2],
        own?.hat === "helmet" ? 3 : own?.hat === "bonnet" ? 2 : rimOf(person, own?.model ?? old?.model ?? ""),
      );
      skinned.geometry = g;
    };
    if (party || (own && !own.model)) put(summer);
    else if (own || old || bought || coated(row, now))
      his.in(own?.model ?? old?.model ?? "coat-3").then(put, (e: unknown) => {
        console.warn("no coat", String(e));
      });
    else put(summer);
  };
  const wears = ({ person, row, costume }: Look): string | null => {
    if (costume && (indoors || !kit.lent())) return costume.model;
    if (indoors) return null;
    const now = chillOf(world.get().month, skies().snow);
    return past() ? (olden(person, row, now)?.model ?? null) : kit.suit() || coated(row, now) ? "coat-3" : null;
  };
  const changes = (): void => {
    const next = bodyFor();
    if (next === asked) return;
    asked = next;
    dressed()
      .then(async (look) => {
        const model = wears(look);
        await Promise.all([model ? look.in(model).catch(() => null) : null, look.fine?.().catch(() => null)]);
        return look;
      })
      .then((look) => {
        if (next !== asked) return;
        leaves(body.face, head);
        body = look;
        faces();
        map.value = body.map;
        masks();
        fills();
        cold = -1;
        weather();
      })
      .catch((e: unknown) => {
        console.warn("he stays as he was", String(e));
      });
  };
  const closes = (): void => {
    if (feel.uHands.value !== palms) {
      palms = feel.uHands.value;
      hands.array = build?.handsOf(palms) ?? palms;
    }
    if (feel.uThumbs.value !== thumbs) {
      thumbs = feel.uThumbs.value;
      tips.array = build?.handsOf(thumbs) ?? thumbs;
    }
  };
  const joint = (bone: number, m: THREE.Matrix4): THREE.Matrix4 => {
    const e = twelve.fill(0);
    posed(drawn, bones, bone, one.value, 1 - mix.value, e);
    if (mix.value) posed(drawn, bones, bone, two.value, mix.value, e);
    m.set(e[0], e[1], e[2], e[3], e[4], e[5], e[6], e[7], e[8], e[9], e[10], e[11], 0, 0, 0, 1);
    if (build) m.multiply(build.shiftOf(bone));
    return tall.x === 1 && tall.y === 1 ? m : m.premultiply(shrinks.makeScale(tall.x, tall.y, tall.z));
  };
  const spare = (from: Float32Array, holds: boolean): void => {
    for (let q = 0; q < wide; q += 1) cells[frames * wide + q] = THREE.DataUtils.toHalfFloat(from[q]);
    tell(frames, 1, holds);
    one.value.set(frames, 1, 0);
    two.value.copy(one.value);
    mix.value = 0;
  };
  const holding = (given: Jumped | null): boolean => {
    const rides = live || indoors || id !== MINE.body ? undefined : hold.astride?.rides;
    if (rides) {
      if (given) mixed.set(given.cells);
      else
        for (let n = 0; n < bones; n += 1) {
          const e = twelve.fill(0);
          posed(cells, bones, n, one.value, 1 - mix.value, e);
          if (mix.value) posed(cells, bones, n, two.value, mix.value, e);
          mixed.set(e, n * 12);
        }
      if (!armed) before.copy(feel.uFists.value);
      if (rides(whole, mixed, feel)) {
        armed = true;
        spare(mixed, true);
        return true;
      }
    }
    if (armed) {
      armed = false;
      feel.uFists.value.copy(before);
    }
    return false;
  };
  return {
    hero: (): boolean => {
      if (!heroic) {
        heroic = true;
        cold = -1;
        weather();
      }
      return feast || body.costume?.id === "captain";
    },
    caped: (): boolean => body.costume?.id === "captain",
    whole,
    sees: (who: Met | null): void => {
      met = who;
    },
    scaled: (): number => body.tall,
    skull: crown,
    size,
    joint,
    feel,
    fresh: () => {
      tell(0, frames, !free);
    },
    play: (a: Act, at: number, b: Act = a, bt = at, k = 0, jump: Jumped | null = null) => {
      if (mine) {
        changes();
        weather();
      }
      closes();
      if (fine.parent) {
        moodOf(uni.uT.value, MINE.own, met, 0, mood);
        mien.mood.value.set(mood.lids, mood.mouth, mood.jaw, mood.round);
        mien.mien.value.set(mood.brow, mood.aside, mood.up, 0);
      }
      one.value.set(a[0], a[1], at);
      two.value.set(b[0], b[1], bt);
      mix.value = k;
      const given = live ? null : jump;
      if (!holding(given) && given) spare(given.cells, false);
    },
  };
};
export type Figure = Awaited<ReturnType<typeof figure>>;
