import { bytesOf } from "../packed/binary";
import { dressed as feasted } from "../you/feast.ts";
import * as THREE from "three";
import { sunWay, uni } from "../core/core";
import { MINE } from "../people/mine";
import { crowdDay } from "../events/mass/areas";
import { RED } from "../events/guests";
import {
  BARE,
  captain,
  chillOf,
  clad,
  coated,
  CUTS,
  FITTED,
  olden,
  oldWear,
  rimOf,
  sewn,
  tailored,
  tee,
  wearOf,
  WORN,
} from "../people/clothes";
import { puts } from "../people/fine.ts";
import { moved } from "../people/fine.glsl.ts";
import { type Met, type Mood, moodOf } from "../people/mood.ts";
import { past } from "../core/past";
import { kit } from "../shops/kit.ts";
import { type Suit, suited } from "../shops/rules.ts";
import { skies } from "../sky/skies";
import { world } from "../core/world";
import { type Build, buildFor } from "../you/fitted.ts";
import { faced, type Head, headOf, leaves, lends } from "../people/heads.ts";
import { type Look, library, lookOf } from "../you/look.ts";
import { chosen, chosenKey } from "../you/who";
import { hold } from "./hold";
import type { Jumped } from "./jumper.ts";

export type Act = readonly [first: number, count: number, fps: number, speed: number];
export { MINE };
const skin = `
attribute vec4 joints; attribute vec4 shares; uniform sampler2D uBones; uniform vec3 uOne; uniform vec3 uTwo; uniform float uMix;
mat4 boneAt(float b, float row) { ivec2 o = ivec2(int(b + 0.5) * 3, int(row + 0.5)); return transpose(mat4(texelFetch(uBones, o, 0), texelFetch(uBones, o + ivec2(1, 0), 0), texelFetch(uBones, o + ivec2(2, 0), 0), vec4(0.0, 0.0, 0.0, 1.0))); }
mat4 poseAt(float row) { return boneAt(joints.x, row) * shares.x + boneAt(joints.y, row) * shares.y + boneAt(joints.z, row) * shares.z; }
mat4 actAt(vec3 a) { float i = floor(a.z); return poseAt(a.x + mod(i, a.y)) * (1.0 - a.z + i) + poseAt(a.x + mod(i + 1.0, a.y)) * (a.z - i); }
mat4 posed() { return actAt(uOne) * (1.0 - uMix) + actAt(uTwo) * uMix; }
uniform vec3 uTall; uniform float uShod; uniform vec2 uFists; uniform vec2 uUp; uniform float uPoint; uniform vec2 uThumb; uniform vec2 uGust; uniform vec3 uHands[6]; uniform vec3 uThumbs[6];
vec3 spun(vec3 v, vec3 e, float a) { return v * cos(a) + cross(e, v) * sin(a) + e * dot(e, v) * (1.0 - cos(a)); }
vec3 closed(vec3 p, inout vec3 n) {
  int k = p.x > 0.0 ? 0 : 3; float much = p.x > 0.0 ? uFists.x : uFists.y, lifts = p.x > 0.0 ? uThumb.x : uThumb.y;
  if (abs(lifts) > 0.02) {
    vec3 from = p - uThumbs[k], w = uThumbs[k + 1], e = uThumbs[k + 2]; float out1 = dot(from, w);
    if (out1 > 0.0 && out1 < 0.1 && length(from - w * out1) < 0.03) { float a = lifts * smoothstep(0.0, 0.015, out1); n = spun(n, e, a); return uThumbs[k] + spun(from, e, a); }
  }
  if (much < 0.02) return p;
  vec3 at = uHands[k], f = uHands[k + 1], h = uHands[k + 2], d = p - at; float far = dot(d, f), up = dot(d, h);
  if (abs(dot(d, cross(f, h)) - (p.x > 0.0 ? 0.0 : uPoint)) < 0.0105) much *= 1.0 - (p.x > 0.0 ? uUp.x : uUp.y);
  if (much < 0.02) return p;
  if (far <= 0.0 || up > 0.03 || length(d) > 0.14) return p;
  float big = 0.021 / much, t = far / big, nf = dot(n, f), nh = dot(n, h);
  n += f * (nf * cos(t) - nh * sin(t) - nf) + h * (nf * sin(t) + nh * cos(t) - nh);
  return at + d - f * far - h * up + h * big + (f * sin(t) - h * cos(t)) * (big - up);
}
vec3 tucked(vec3 p) { float much = uShod * (1.0 - smoothstep(0.235, 0.33, p.y)); vec2 leg = vec2(sign(p.x) * 0.117, -0.018); return vec3(leg.x + (p.x - leg.x) * (1.0 - 0.62 * much), mix(p.y, max(p.y, 0.05), much), leg.y + (p.z - leg.y) * (1.0 - 0.62 * much)); }
vec3 beaten(vec3 p, vec3 rest, vec3 n, bool curls) {
  float y = rest.y / uSkull.y, shirt = smoothstep(0.5, 0.56, y) * (1.0 - smoothstep(0.76, 0.86, y)) * (1.0 - smoothstep(0.2, 0.28, abs(rest.x))), legs = smoothstep(0.04, 0.1, y) * (1.0 - smoothstep(0.4, 0.5, y));
  float wave = 0.6 * sin(rest.y * 34.0 - uGust.y + rest.x * 19.0) + 0.4 * sin(rest.y * 67.0 + rest.z * 41.0 - uGust.y * 1.7);
  return p + n * wave * uGust.x * (0.013 * shirt * (1.6 - smoothstep(0.52, 0.7, y)) + 0.007 * legs + (curls ? 0.008 : 0.0));
}`;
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
  posed: boolean,
  head: Head | null = null,
  fine = false,
): M => {
  if (fine) material.defines = { ...material.defines, FINE: "" };
  const cut = more.uCut as THREE.IUniform<number> | undefined;
  material.customProgramCacheKey = () =>
    `self${flat}${posed}${head !== null}${fine}${cut && !flat ? sewn(cut.value) : ""}`;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSeason: uni.uSeason, uNight: uni.uNight, uSun: { value: sunWay } }, more);
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", clean);
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform vec3 uSun; uniform float uFloor;${posed ? `uniform float uCut;\n${moved("uniform")}\n${FITTED.replace("attribute vec4 wear", "uniform vec4 wear")}\n${skin}` : ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = ${posed ? "uTall * beaten((pose * vec4(fitted(tucked(shut)), 1.0)).xyz, position, objectNormal, hair())" : "position"};${flat ? laid : ""}`,
      );
    if (posed)
      s.vertexShader = s.vertexShader.replace(
        "#include <beginnormal_vertex>",
        "vec3 atRest = position, plain = normal; goes(atRest, plain); vec3 shut = closed(atRest, plain); mat4 pose = posed(); vec3 objectNormal = mat3(pose) * normal;",
      );
    if (posed) {
      clad(s, flat);
      s.vertexShader = s.vertexShader.replace("combed(normal)", "combed(plain)");
      if (head) faced(s, head);
    }
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
    else if (cut) tailored(s, cut.value, material);
  };
  return material;
};
export const HEAD = 8;
/** Adds the share of a bone, twelve numbers, as it stands at a moment of an act. */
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
/** The player's own body. `poses` is a file, or rows that somebody writes himself. After the rows of a file there is one more, for a jump and for what he does with a gun on a ride. With `helmeted` he leaves his hat at home, with `free` his hands hold nothing in these rows, and `indoors` he wears no coat and holds nothing. The rows are always those of the men; whoever has another body is drawn from her own, made of them here. A body of another size is as large as a grown one in them and is drawn smaller: `sized` says whether it is drawn so here, or whatever he rides with him by `scaled`, or whether he keeps his size in the rows because what he sits in does not shrink. */
export const figure = async (
  id: string,
  bones: number,
  frames: number,
  floor: THREE.IUniform<number>,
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
      /** His feet are in skating boots: his own shoes and the ends of his trousers go inside them. */ uShod: {
        value: 0,
      },
      uFists: { value: new THREE.Vector2() },
      /** A hand that is closed but for its middle finger, and how far its thumb is turned out, in radians. */ uUp: {
        value: new THREE.Vector2(),
      },
      /** So far beside the middle finger of the right hand the one lies that stays out: the first one points. */ uPoint:
        { value: 0 },
      uThumb: { value: new THREE.Vector2() },
      uThumbs: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
      uGust: { value: new THREE.Vector2() },
      uHands: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
    },
    hands = { uHands: { value: feel.uHands.value }, uThumbs: { value: feel.uThumbs.value } },
    skull = new THREE.Vector3(),
    size = new THREE.Vector3(),
    crown = new THREE.Vector3(),
    twelve = new Float64Array(12),
    rows = new THREE.DataTexture(cells, bones * 3, live ? frames : frames + 1, THREE.RGBAFormat, THREE.HalfFloatType),
    one = { value: new THREE.Vector3(0, 1, 0) },
    two = { value: new THREE.Vector3(0, 1, 0) },
    mix = { value: 0 },
    more = {
      ...feel,
      ...hands,
      uTall: { value: new THREE.Vector3(1, 1, 1) },
      uBones: { value: rows },
      uOne: one,
      uTwo: two,
      uMix: mix,
      uFloor: floor,
      wear: { value: new THREE.Vector4() },
      uSkull: { value: skull },
      uCut: { value: CUTS.indexOf(body.row.cut as (typeof CUTS)[number]) },
    },
    cutOf = (name: string): number => CUTS.indexOf(name as (typeof CUTS)[number]);
  /** What is drawn: his own rows, or hers beside them. */
  let drawn = cells,
    palms = feel.uHands.value,
    thumbs = feel.uThumbs.value,
    asked = first;
  let build: Build | null = null;
  const tall = more.uTall.value,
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
    skull.set(...body.skull);
    size.fromArray(body.size);
    crown.copy(skull);
    if (build) crown.applyMatrix4(back.copy(build.shiftOf(HEAD)).invert());
    hands.uHands.value = build?.handsOf(palms) ?? palms;
    hands.uThumbs.value = build?.handsOf(thumbs) ?? thumbs;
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
  const skinned = new THREE.Mesh(
      body.summer,
      dress(
        new THREE.MeshStandardMaterial({
          map: body.map,
          alphaTest: 0.45,
          alphaToCoverage: true,
          roughness: 0.86,
          side: THREE.DoubleSide,
        }),
        false,
        more,
        true,
        head,
      ),
    ),
    shade = new THREE.Mesh(body.summer, dress(dark(), true, more, true)),
    whole = new THREE.Group();
  skinned.receiveShadow = shade.receiveShadow = true;
  skinned.frustumCulled = shade.frustumCulled = false;
  whole.add(skinned, shade);
  /** His fine face, which hangs on the skin: `bare` while it is drawn, so that the old skin under it is not. */
  const mien = { mood: { value: new THREE.Vector4() }, mien: { value: new THREE.Vector4() } },
    mood: Mood = { lids: 0, mouth: 0, jaw: 0, round: 0, brow: 0, aside: 0, up: 0 },
    fine = new THREE.Mesh(
      new THREE.BufferGeometry(),
      dress(
        new THREE.MeshStandardMaterial({ map: body.map, roughness: 0.86, side: THREE.DoubleSide }),
        false,
        { ...more, ...mien },
        true,
        head,
        true,
      ),
    );
  let pieces = 0,
    met: Met | null = null;
  fine.receiveShadow = true;
  fine.frustumCulled = false;
  const dons = (on: number): void => {
    pieces = on;
    more.wear.value.w = on + (fine.parent ? BARE : 0);
  };
  const masks = (): void => {
    const his = body;
    fine.removeFromParent();
    fine.material.map = his.map;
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
    /** 1 July, when he has chosen no costume. */ feast = false,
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
      const cut = cutOf(party || (own && !own.model) ? row.cut : (own?.cut ?? old?.cut ?? bought?.cut ?? row.cut));
      if (cut !== more.uCut.value) for (const m of [skinned, fine]) m.material.needsUpdate = true;
      more.uCut.value = cut;
      more.wear.value.set(coat, accent, leather, 0);
      dons(helmeted ? on & ~WORN.hat : on);
      head.fine.uBrow.value.set(
        his.size[0],
        his.size[1],
        his.size[2],
        own?.hat === "helmet" ? 3 : own?.hat === "bonnet" ? 2 : rimOf(person, own?.model ?? old?.model ?? ""),
      );
      skinned.geometry = shade.geometry = g;
    };
    if (party || (own && !own.model)) put(summer);
    else if (own || old || bought || coated(row, now))
      his.in(own?.model ?? old?.model ?? "coat-3").then(put, (e: unknown) => {
        console.warn("no coat", String(e));
      });
    else put(summer);
  };
  /** What he wears in this season and time: the name of its model, or null for his own clothes alone. */
  const wears = ({ person, row, costume }: Look): string | null => {
    if (costume && (indoors || !kit.lent())) return costume.model;
    if (indoors) return null;
    const now = chillOf(world.get().month, skies().snow);
    return past() ? (olden(person, row, now)?.model ?? null) : kit.suit() || coated(row, now) ? "coat-3" : null;
  };
  /** He has chosen to look otherwise: what is new is fetched, with the coat that goes over it, and then all of it changes in one picture. */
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
        skinned.material.map = body.map;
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
      hands.uHands.value = build?.handsOf(palms) ?? palms;
    }
    if (feel.uThumbs.value !== thumbs) {
      thumbs = feel.uThumbs.value;
      hands.uThumbs.value = build?.handsOf(thumbs) ?? thumbs;
    }
  };
  /** Where a bone stands now, after `play`: takes a point of his resting body to its place in `whole`, whoever is drawn. */
  const joint = (bone: number, m: THREE.Matrix4): THREE.Matrix4 => {
    const e = twelve.fill(0);
    posed(drawn, bones, bone, one.value, 1 - mix.value, e);
    if (mix.value) posed(drawn, bones, bone, two.value, mix.value, e);
    m.set(e[0], e[1], e[2], e[3], e[4], e[5], e[6], e[7], e[8], e[9], e[10], e[11], 0, 0, 0, 1);
    if (build) m.multiply(build.shiftOf(bone));
    return tall.x === 1 && tall.y === 1 ? m : m.premultiply(shrinks.makeScale(tall.x, tall.y, tall.z));
  };
  /** Draws him from the row after those of his file. */
  const spare = (from: Float32Array, holds: boolean): void => {
    for (let q = 0; q < wide; q += 1) cells[frames * wide + q] = THREE.DataUtils.toHalfFloat(from[q]);
    tell(frames, 1, holds);
    one.value.set(frames, 1, 0);
    two.value.copy(one.value);
    mix.value = 0;
  };
  /** On a ride, or on his belly, with something in his hand: the pose goes through whatever he holds, and is drawn from the spare row. */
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
    /** Whether he flies as the captain today, who has a cape. Asked once, he does so whenever it is 1 July. */ hero: (): boolean => {
      if (!heroic) {
        heroic = true;
        cold = -1;
        weather();
      }
      return feast || body.costume?.id === "captain";
    },
    /** Whether he has a cape on the ground too. */ caped: (): boolean => body.costume?.id === "captain",
    whole,
    /** Whom his eyes may meet: seen from his head. */ sees: (who: Met | null): void => {
      met = who;
    },
    /** Whatever he rides with him is drawn so large, when he was made with `ride`. */ scaled: (): number => body.tall,
    /** The middle of the head, on his resting body as `joint` takes it. */ skull: crown,
    /** Half the width, height and depth of his head. */ size,
    joint,
    /** How far each hand is closed, and how the wind pulls at his clothes. */ feel,
    /** After the rows that he was given have changed. */ fresh: () => {
      tell(0, frames, !free);
    },
    /** Two acts, or in a jump the body that somebody mixed for this moment. */ play: (
      a: Act,
      at: number,
      b: Act = a,
      bt = at,
      k = 0,
      jump: Jumped | null = null,
    ) => {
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
