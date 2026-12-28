import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  atan,
  attribute,
  cameraPosition,
  float,
  fwidth,
  mix,
  positionGeometry,
  smoothstep,
  step,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { now } from "../../draw/blocks/now.ts";
import { Surface } from "../../draw/blocks/surface.ts";
import { leafAt } from "../../people/cloth-stitch.ts";
import { paler } from "../../people/cloth-pattern.ts";
import { DYES, LEAST, LOW, ROOM, SPARSEST, STEP, WAYS } from "./look.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
export interface CrowdOwn {
  uFrom: { value: THREE.Vector2 };
  uHim: { value: THREE.Vector4 };
  uShow: { value: THREE.Vector3 };
  uCheer: { value: number };
  uWhole: { value: number };
}
interface Seen {
  say: V4;
  vRest: V2;
  vSpot: V2;
  vDye: V3;
}
const PALETTE = DYES.map((hex) => [16, 8, 0].map((s) => (((hex >> s) & 255) / 255) ** 2.2) as [number, number, number]);
const toss = (p: V2): F => p.dot(vec2(12.9898, 78.233)).sin().mul(43758.5453).fract() as F;
const leaf = (p: V2): Node<"bool"> => leafAt(p);
const dyeAt = (k: F): V3 => {
  let out = vec3(...PALETTE[0]) as V3;
  for (let i = 1; i < PALETTE.length; i += 1) out = k.equal(i).select(vec3(...PALETTE[i]) as V3, out) as V3;
  return out;
};
export const asideAt = (p: V2, from: V2): V2 => {
  const d = p.sub(from) as unknown as V2,
    far = d.length() as F,
    keep = far.greaterThanEqual(ROOM).or(far.lessThan(0.0001)),
    moved = from.add(d.mul(float(LEAST).add(far.mul(1 - LEAST / ROOM))).div(far.max(1e-4))) as unknown as V2;
  return keep.select(p, moved) as V2;
};
const stanceOf = (close: boolean, own: CrowdOwn) => {
  const who = attribute<"vec4">("who", "vec4"),
    bent = attribute<"vec4">("bent", "vec4"),
    rest = attribute<"vec2">("rest", "vec2"),
    dye = attribute<"vec4">("dye", "vec4"),
    spot = attribute<"vec2">("spot", "vec2"),
    from = uniform(own.uFrom.value) as unknown as V2,
    him = uniform(own.uHim.value) as unknown as V4,
    p0 = from.add(who.xy.mul(float(STEP))) as unknown as V2,
    ground = float(LOW).add(who.z.mul(0.01)) as unknown as F,
    far1 = p0.sub(him.xy).length() as unknown as F,
    real = (close
      ? far1.greaterThanEqual(him.z).or(far1.lessThan(him.w))
      : far1.lessThan(him.z)) as unknown as Node<"bool">,
    beside = asideAt(p0, him.xy as unknown as V2),
    cam = vec2(cameraPosition.x, cameraPosition.z.negate()) as unknown as V2,
    low = cameraPosition.y.sub(ground).sub(1.6).abs().lessThan(1.6),
    stands = low.select(asideAt(beside, cam), beside) as unknown as V2,
    look1 = who.w.div(WAYS).floor() as unknown as F,
    flagged = look1.div(32).floor().mod(2) as unknown as F,
    worn1 = look1.div(128).floor() as unknown as F,
    caped = step(3.5, worn1) as unknown as F,
    hat1 = worn1.sub(caped.mul(4)) as unknown as F,
    part = bent.w,
    say = varying(
      vec4(
        part.greaterThan(2.5).select(hat1, look1.mod(16)),
        look1.div(16).floor().mod(2),
        look1.div(64).floor().mod(2),
        part,
      ),
    ) as unknown as V4;
  return {
    who,
    bent,
    rest,
    dye,
    spot,
    stands,
    ground,
    real,
    part,
    flagged,
    caped,
    hat1,
    say,
    show: uniform(own.uShow.value) as unknown as V3,
    time: now.time,
    whole: uniform(own.uWhole.value) as unknown as F,
    cheer: own.uCheer as unknown as F,
  };
};
const one = () => attribute<"vec3">("one", "vec3");
const two = () => attribute<"vec3">("two", "vec3");
const claps = () => attribute<"vec3">("claps", "vec3");
const both = () => attribute<"vec3">("both", "vec3");
const films = () => attribute<"vec3">("films", "vec3");
type Seat = ReturnType<typeof stanceOf>;
const waveOf = (seat: Seat) => {
  const { who, rest, show, stands, time, cheer, part, flagged } = seat,
    base = positionGeometry as unknown as V3,
    own1 = toss(who.xy.mul(0.013)),
    slot = time.div(6).add(own1.mul(9)) as unknown as F,
    luck = toss(vec2(own1, slot.floor()) as unknown as V2),
    over = smoothstep(0, 0.08, slot.fract()).mul(float(1).sub(smoothstep(0.9, 1, slot.fract()))) as unknown as F,
    lively = cheer.mul(
      float(0.75).add(
        float(0.5)
          .mul(stands.x.mul(0.11).add(time.mul(0.31)).sin())
          .mul(stands.y.mul(0.13).sub(time.mul(0.23)).sin()),
      ),
    ) as unknown as F,
    beat = time.mul(own1.add(5.6)).add(own1.mul(40)) as unknown as F,
    branchFlag = flagged.greaterThan(0.5).and(luck.lessThan(lively.mul(0.62))),
    branchClap = branchFlag.not().and(luck.lessThan(lively.mul(0.74))),
    branchFilm = branchFlag.not().and(branchClap.not()).and(show.z.greaterThan(0)).and(luck.greaterThan(0.86)),
    branchBoth = branchFlag.not().and(branchClap.not()).and(branchFilm.not()).and(luck.lessThan(lively)),
    hop = branchBoth.select(over.mul(0.09).mul(beat.mul(0.9).sin().abs()).mul(cheer), float(0)) as unknown as F,
    flagMix = mix(
      base,
      mix(one(), two(), float(0.5).add(float(0.5).mul(beat.sin())) as unknown as F).mul(0.001),
      over,
    ) as unknown as V3,
    clapMix = mix(
      base,
      mix(base, claps(), float(0.86).add(float(0.14).mul(beat.mul(2.6).sin())) as unknown as F),
      over,
    ) as unknown as V3,
    bothMix = mix(base, both(), over) as unknown as V3,
    moved0 = branchFlag.select(
      flagMix,
      branchClap.select(
        clapMix,
        branchFilm.select(mix(base, films(), over) as unknown as V3, branchBoth.select(bothMix, base)),
      ),
    ) as unknown as V3,
    capeWave = float(0.06)
      .mul(float(1).sub(rest.y))
      .mul(
        float(0.5).add(float(0.5).mul(time.mul(own1.add(1.3)).add(rest.x.mul(4)).add(own1.mul(40)).sin())),
      ) as unknown as F,
    shirtPart = part.greaterThan(1.5).and(part.lessThan(2.5)),
    shirtWaveZ = float(0.05)
      .mul(rest.x)
      .mul(rest.x.mul(9).sub(time.mul(9)).add(own1.mul(40)).sin()) as unknown as F,
    moved1 = part.greaterThan(4.5).select(moved0.sub(vec3(0, 0, capeWave)), moved0) as unknown as V3,
    moved2 = shirtPart.select(
      moved1.add(vec3(0, float(0.03).mul(rest.x).negate(), shirtWaveZ)),
      moved1,
    ) as unknown as V3;
  return { moved: moved2, hop, own1 };
};
type Wave = ReturnType<typeof waveOf>;
const poseOf = (seat: Seat, fine: boolean, wave: Wave): { at: V3; up: V3 } => {
  const { who, bent, rest, dye, show, stands, ground, time, whole, part, flagged, caped, hat1 } = seat,
    { moved, hop, own1 } = wave,
    sees = show.z.greaterThan(own1.mul(4)),
    wayBase = who.w.mod(WAYS).mul((Math.PI * 2) / WAYS) as unknown as F,
    wayA = atan(show.y.sub(stands.y), show.x.sub(stands.x)).add(own1.sub(0.5).mul(0.7)) as unknown as F,
    wayB = sees.select(wayA, wayBase) as unknown as F,
    moved3 = sees.select(moved.sub(vec3(0, 0, dye.a.mul(0.275))), moved) as unknown as V3,
    moved4 = vec3(
      moved3.x.add(
        float(0.018)
          .mul(positionGeometry.y)
          .mul(time.mul(own1.mul(0.5).add(0.7)).add(own1.mul(60)).sin()),
      ),
      moved3.y,
      moved3.z,
    ) as unknown as V3,
    way = wayB.add(1.5708).add(float(0.12).mul(time.mul(0.23).add(own1.mul(80)).sin())) as unknown as F,
    hatRange = part.greaterThan(2.5).and(part.lessThan(3.5)),
    bare0 = part
      .greaterThan(0.5)
      .and(
        part
          .lessThan(2.5)
          .select(
            flagged.lessThan(0.5),
            part
              .greaterThan(4.5)
              .select(caped.lessThan(0.5), part.greaterThan(3.5).select(hat1.lessThan(2.5), hat1.lessThan(0.5))),
          ),
      ),
    bare1 = fine ? bare0.or(hatRange.and(hat1.greaterThan(2.5))) : bare0,
    raised = !fine ? hatRange.select(moved4.add(vec3(0, float(0.24).mul(rest.x), 0)), moved4) : moved4,
    away1 = cameraPosition.sub(vec3(stands.x, ground, stands.y.negate())).length() as unknown as F,
    widen = float(1)
      .add(float(0.35).mul(smoothstep(40, 110, away1)))
      .mul(whole.div(away1.max(1)).clamp(SPARSEST, 1).pow(-0.75) as unknown as F) as unknown as F,
    moved2 = !fine ? (vec3(raised.x.mul(widen), raised.y, raised.z.mul(widen)) as unknown as V3) : raised,
    c1 = way.cos(),
    s1 = way.sin(),
    size1 = float(0.93).add(own1.mul(0.11)) as unknown as F,
    placed = vec3(
      stands.x.add(moved2.x.mul(c1).add(moved2.z.mul(s1)).mul(size1)),
      ground.add(moved2.y.mul(size1)).add(hop),
      stands.y.negate().add(moved2.z.mul(c1).sub(moved2.x.mul(s1)).mul(size1)),
    ) as unknown as V3,
    at = seat.real.or(bare1).select(vec3(0, -9999, 0), placed) as unknown as V3,
    up = vec3(
      bent.x.mul(c1).add(bent.z.mul(s1)),
      bent.y,
      bent.z.mul(c1).sub(bent.x.mul(s1)),
    ).normalize() as unknown as V3;
  return { at, up };
};
const seenOf = (seat: Seat): Seen => ({
  say: seat.say,
  vRest: varying(seat.rest) as unknown as V2,
  vSpot: varying(seat.spot) as unknown as V2,
  vDye: varying(seat.dye.rgb.pow(2.2)) as unknown as V3,
});
const clothOf = (say: V4, vRest: V2, fine: boolean): V3 => {
  const red = vec3(0.56, 0.008, 0.014) as unknown as V3,
    white = vec3(0.84, 0.83, 0.8) as unknown as V3,
    cape = vRest.x
      .sub(0.5)
      .abs()
      .greaterThan(0.36)
      .or(leaf(vec2(vRest.x.sub(0.5).mul(27), float(11.5).sub(vRest.y.sub(0.5).mul(37))) as unknown as V2))
      .select(red, white) as unknown as V3,
    foam1 = vRest.y.greaterThan(0).and(vRest.y.mul(2.5).fract().greaterThan(0.5)).select(white, red) as unknown as V3,
    whiteCap = say.x.greaterThan(1.5).and(say.x.lessThan(2.5)),
    capWhite = fine
      ? whiteCap.xor(leaf(vec2(vRest.x.mul(330), float(11.5).sub(vRest.y.sub(0.052).mul(330))) as unknown as V2))
      : whiteCap,
    hat = capWhite.select(white, vec3(0.5, 0.01, 0.016)) as unknown as V3,
    shirt = vRest.x
      .sub(0.5)
      .abs()
      .greaterThan(0.25)
      .or(leaf(vec2(vRest.x.sub(0.5).mul(47.5), float(11.5).sub(vRest.y.sub(0.5).mul(23.7))) as unknown as V2))
      .select(red, white) as unknown as V3,
    brown = vec3(0.36, 0.21, 0.1) as unknown as V3;
  return say.w
    .greaterThan(4.5)
    .select(
      cape,
      say.w
        .greaterThan(3.5)
        .select(
          foam1,
          say.w
            .greaterThan(2.5)
            .select(hat, say.w.greaterThan(1.5).select(shirt, say.w.greaterThan(0.5).select(brown, brown))),
        ),
    ) as unknown as V3;
};
const skinOf = (map: THREE.Texture, fine: boolean, close: boolean, seen: Seen): V3 => {
  const { say, vRest, vSpot, vDye } = seen,
    x = vRest.x.abs() as unknown as F,
    y = vRest.y as unknown as F;
  let mine: V2 = vec2(0, 0) as unknown as V2,
    skin: V3 = vDye,
    fold: F = float(1) as unknown as F,
    head1: Node<"bool"> = y.greaterThan(1.5);
  if (fine) {
    const raw = (texture(map, vSpot) as unknown as V4).rgb as unknown as V3,
      lod = (texture(map, vSpot).level(float(4)) as unknown as V4).rgb as unknown as V3;
    mine = (close ? vSpot : (vSpot.mul(vec2(2, 4)).fract() as unknown as V2)) as unknown as V2;
    skin = (close ? paler(raw) : raw) as unknown as V3;
    head1 = mine.x.greaterThan(0.6667);
    fold = skin
      .dot(vec3(0.33))
      .div(lod.dot(vec3(0.33)).max(0.01))
      .clamp(0.72, 1.2) as unknown as F;
  }
  const soft1 = fwidth(y).add(0.003) as unknown as F,
    sleeve = x.sub(0.21).mul(0.72).sub(y.sub(1.43).mul(0.69)) as unknown as F,
    on1 = smoothstep(float(0.9).sub(soft1), float(0.9).add(soft1), y)
      .mul(
        x
          .lessThan(0.26)
          .select(float(1), float(1).sub(smoothstep(float(0.23).sub(soft1), float(0.23).add(soft1), sleeve))),
      )
      .mul(
        float(1).sub(
          float(1)
            .sub(smoothstep(0.08, 0.088, x))
            .mul(smoothstep(float(1.455).sub(soft1), float(1.455).add(soft1), y.add(x.mul(0.35)) as unknown as F)),
        ),
      ) as unknown as F,
    shirt0 = dyeAt(say.x.add(0.5).floor() as unknown as F),
    shirtL = fine
      ? say.y
          .greaterThan(0.5)
          .and(x.lessThan(0.13))
          .and(leaf(vec2(x.mul(78), float(11.5).sub(y.sub(1.24).mul(78))) as unknown as V2))
      : null,
    shirt = shirtL
      ? (shirtL.select(
          shirt0.g.greaterThan(0.4).select(vec3(0.5, 0.01, 0.016), vec3(0.8, 0.79, 0.76)) as unknown as V3,
          shirt0,
        ) as unknown as V3)
      : shirt0,
    dressed = mix(skin, shirt.mul(float(0.55).add(fold.mul(0.45))), on1) as unknown as V3,
    skinCol = head1.select(skin, dressed) as unknown as V3,
    cheek1 = mine.sub(vec2(0.66667, 0)).mul(vec2(3, 2)) as unknown as V2,
    cheek = fine
      ? head1
          .and(say.z.greaterThan(0.5))
          .and(cheek1.y.lessThan(0.6))
          .and(
            leaf(
              vec2(
                cheek1.x.sub(0.5).abs().sub(0.095).mul(330),
                float(11.5).add(cheek1.y.sub(0.4).mul(300)),
              ) as unknown as V2,
            ),
          )
      : null;
  return (cheek ? cheek.select(mix(skinCol, vec3(0.5, 0.012, 0.018), 0.85) as unknown as V3, skinCol) : skinCol) as V3;
};
const paintOf = (map: THREE.Texture, fine: boolean, close: boolean, seen: Seen): V3 =>
  seen.say.w.greaterThan(0.5).select(clothOf(seen.say, seen.vRest, fine), skinOf(map, fine, close, seen)) as V3;
export const crowdOf = (map: THREE.Texture, fine: boolean, close: boolean, name: string, own: CrowdOwn): Surface =>
  new Surface(
    name,
    () => {
      const seat = stanceOf(close, own),
        wave = waveOf(seat),
        seen = seenOf(seat);
      return {
        look: "cloth",
        pixel: paintOf(map, fine, close, seen),
        rough: float(0.86),
        shape: () => poseOf(seat, fine, wave),
      };
    },
    THREE.DoubleSide,
  );
