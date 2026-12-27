import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { Jumped, Moved } from "./jumper.ts";

/** What crouch-bake.ts wrote: a row holds the turns of all bones as seen from the ground, and where his hips are. An act has its first row, how many, pictures a second and metres a second. */
export interface Sheet {
  wide: number;
  acts: Record<"wait" | "go" | "slide" | "lies" | "creeps", [first: number, count: number, fps: number, speed: number]>;
  bones: string[];
  above: number[];
  rest: number[] /** What of him can touch the ground: a bone, from its joint to there, and how thick he is there. First the balls of his feet. */;
  touches: [bone: number, x: number, y: number, z: number, thick: number][];
}
/** `much`: how far down he is, `lies`: how far from there to flat on the ground, `slides`: how much of that is the slide, which began `since` seconds ago. */
export interface Low {
  much: number;
  lies: number;
  slides: number;
  since: number;
  speed: number;
  back: boolean;
}
const STARTS = 0.25,
  MIXES = 0.18,
  /** His steps are no quicker than at this pace in m/s. */ MOST = 2.4,
  /** Already at a small part of the way he is lifted out of the ground. */ SOON = 8;
const eased = (t: number): number => t * t * (3 - 2 * t);
/** Lays the crouch, and the crawl over that, over whatever his body does, bone by bone. The result is a pose like that of a jump, so whoever draws him with something in his hands takes it as it is. */
export const croucher = (
  { wide, acts, bones, above, rest: places, touches }: Sheet,
  given: Uint16Array,
  most = MOST,
) => {
  const n = bones.length,
    own = Float32Array.from(given, (v) => DataUtils.fromHalfFloat(v)),
    rest = bones.map((_, k) => new Vector3().fromArray(places, k * 3)),
    gaps = rest.map((p, k) => (above[k] < 0 ? p.clone() : p.clone().sub(rest[above[k]]))),
    tips = touches.map(([bone, x, y, z, thick]) => ({ bone, off: new Vector3(x, y, z), thick }));
  const turns = bones.map(() => new Quaternion()),
    hips = new Vector3(),
    at = bones.map(() => new Vector3()),
    q = new Quaternion(),
    p = new Vector3(),
    m = new Matrix4();
  const out: Jumped = {
    cells: new Float32Array(n * 12),
    turns: bones.map(() => new Quaternion()),
    hips: new Vector3(),
    share: 0,
    sinks: 0,
  };
  const row = (r: number, share: number): void => {
    if (share <= 0) return;
    const o = r * wide;
    for (let k = 0; k < n; k += 1) turns[k].slerp(q.fromArray(own, o + k * 4), share);
    hips.lerp(p.fromArray(own, o + n * 4), share);
  };
  /** The picture between two rows of an act comes in with this share over what there is. */
  const act = (name: keyof typeof acts, x: number, round: boolean, share: number): void => {
    if (share <= 0) return;
    const [first, count] = acts[name],
      t = round ? ((x % count) + count) % count : Math.min(count - 1, Math.max(0, x)),
      low = Math.floor(t),
      f = t - low,
      high = round ? (low + 1) % count : Math.min(count - 1, low + 1);
    row(first + low, (share * (1 - f)) / (1 - share * f));
    row(first + high, share * f);
  };
  let phase = 0,
    waits = 0,
    goes = 0,
    creep = 0;
  return {
    /** Which part of a round of two steps is done, for the sound of his feet, or of two pushes when he crawls. */
    phase: (crawls: boolean): number => (crawls ? creep : phase),
    step: (dt: number, base: Moved, { much, lies, slides, since, speed, back }: Low): Jumped => {
      const [, all, , pace] = acts.go,
        /** An act that goes nowhere has no steps to count. */ metres = (pace * all) / acts.go[2] || Infinity,
        round = (acts.creeps[3] * acts.creeps[1]) / acts.creeps[2] || Infinity,
        still = 1 - Math.min(1, base.share);
      goes = Math.min(1, Math.max(0, goes + (speed > STARTS && !slides ? dt : -dt) / MIXES));
      phase = (((phase + ((back ? -dt : dt) * Math.min(speed, most)) / metres) % 1) + 1) % 1;
      creep = (((creep + ((back ? -dt : dt) * speed * lies) / round) % 1) + 1) % 1;
      waits += dt;
      const crawls = lies * eased(goes);
      act("wait", waits * acts.wait[2], true, 1);
      act("go", phase * all, true, eased(goes));
      act("slide", since * acts.slide[2], false, slides);
      if (crawls < 1) act("lies", waits * acts.lies[2], true, (lies - crawls) / (1 - crawls));
      act("creeps", creep * acts.creeps[1], true, crawls);
      for (let k = 0; k < n; k += 1) out.turns[k].copy(base.turns[k]).slerp(turns[k], much);
      out.hips.copy(base.hips).lerp(hips, much);
      at[0].copy(out.hips);
      for (let k = 1; k < n; k += 1) at[k].copy(gaps[k]).applyQuaternion(out.turns[above[k]]).add(at[above[k]]);
      /** What is mixed leaves him over the ground or in it, so he is moved until the lowest of his feet, knees, hands and elbows touches it. In a slide he sits, and in a jump he hangs. */
      let low = Infinity;
      for (const { bone, off, thick } of tips)
        low = Math.min(low, p.copy(off).applyQuaternion(out.turns[bone]).add(at[bone]).y - thick);
      const gap = -low,
        lifts = gap * still * (1 - slides) * (gap > 0 ? Math.min(1, much * SOON) : much);
      out.hips.y += lifts;
      for (let k = 0; k < n; k += 1) {
        const e = m.makeRotationFromQuaternion(out.turns[k]).elements,
          t = p.copy(rest[k]).applyQuaternion(out.turns[k]),
          o = k * 12,
          { cells } = out;
        cells[o] = e[0];
        cells[o + 1] = e[4];
        cells[o + 2] = e[8];
        cells[o + 3] = at[k].x - t.x;
        cells[o + 4] = e[1];
        cells[o + 5] = e[5];
        cells[o + 6] = e[9];
        cells[o + 7] = at[k].y + lifts - t.y;
        cells[o + 8] = e[2];
        cells[o + 9] = e[6];
        cells[o + 10] = e[10];
        cells[o + 11] = at[k].z - t.z;
      }
      out.share = Math.max(base.share, much);
      out.sinks = base.sinks * (1 - much);
      return out;
    },
  };
};
export type Croucher = ReturnType<typeof croucher>;
