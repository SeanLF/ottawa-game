import rows from "./stages.json" with { type: "json" };
import { all, named, open, type Style, stands } from "../events/on.ts";
import { away, stand } from "./ear.ts";
import { carried } from "./mix.ts";

/** Music that is played at a place: metres within which it is as loud as it gets, and from which on nobody hears it. */
export interface Stage {
  id: string;
  at: number[];
  full: number;
  reach: number;
  songs: string[];
}
export const stages: readonly Stage[] = rows;
/** What is left of a stage's music so far away. */
export const share = (far: number, { full, reach }: Pick<Stage, "full" | "reach">): number => {
  const k = 1 - Math.max(0, Math.min(1, (far - full) / (reach - full)));
  return k * k;
};
/** The stage he hears best, while its event is open. */
export const nearest = (
  x: number,
  y: number,
  month: number,
  hour: number,
  style: Style,
  day: number | null = null,
  list = stages,
): { stage: Stage; share: number } | null => {
  let best: { stage: Stage; share: number } | null = null;
  for (const stage of list) {
    const event = [...named, ...all].find(({ id }) => id === stage.id),
      k = share(Math.hypot(stage.at[0] - x, stage.at[1] - y), stage);
    if (event && k > (best?.share ?? 0) && stands(event, month, style, day) && open(event, hour))
      best = { stage, share: k };
  }
  return best;
};
/** His own music gives way to what is played beside him. It comes back only a little further off than it went, or it would come and go with every step. */
export const yields = (was: boolean, k: number): boolean => k > (was ? 0.06 : 0.14);
const others = new Map<string, number>();
let own = 0,
  hushed = false;
/** Others who play in the street say here how much of them he hears. */
export const plays = (id: string, k: number): void => {
  others.set(id, k);
};
/** Whether his radio and his songs are silent now, because a band is close. */
export const live = (): boolean => {
  hushed = yields(hushed, Math.max(own, ...others.values()));
  return hushed;
};
const LOUD = 0.9,
  SLIDES = 0.35,
  NEXT = 2.5,
  /** Metres in which the sound goes from one ear to both. */ WIDE = 6;
/** Lets the stage near him play, one song after the other. Each of its songs begins where the evening is by now, so that whoever comes back does not hear the same bars again. */
export const stagehand = () => {
  let now: { id: string; ends: () => void } | null = null,
    busy = false,
    song = 0;
  const begin = async (stage: Stage, by: NonNullable<ReturnType<typeof stand>>): Promise<void> => {
    const id = stage.songs[song % stage.songs.length],
      r = await fetch(`/models/music/${id}.m4a`);
    if (!r.ok) throw new Error(`${id} ${r.status}`);
    const url = URL.createObjectURL(await r.blob()),
      ends = (): void => {
        by.gain.gain.setTargetAtTime(0, by.gain.context.currentTime, SLIDES);
        by.own.onended = null;
        now = null;
        setTimeout(() => {
          if (!now) by.own.pause();
          URL.revokeObjectURL(url);
        }, SLIDES * 4000);
      };
    by.own.src = url;
    by.own.onended = () => {
      ends();
      song += 1;
    };
    await by.own.play();
    now = { id: stage.id, ends };
  };
  return ({
    x,
    y,
    look,
    month,
    day,
    hour,
    style,
    out,
  }: {
    x: number;
    y: number;
    look: number;
    month: number;
    day: number;
    hour: number;
    style: Style | null;
    out: boolean;
  }): void => {
    const near = out && style ? nearest(x, y, month, hour, style, day) : null,
      by = stand();
    own = by && near ? near.share : 0;
    if (!by) return;
    if (now && now.id !== near?.stage.id) {
      now.ends();
      return;
    }
    if (!near) return;
    const t = by.gain.context.currentTime,
      far = Math.hypot(near.stage.at[0] - x, near.stage.at[1] - y),
      side = (-(near.stage.at[0] - x) * Math.sin(look) + (near.stage.at[1] - y) * Math.cos(look)) / Math.max(1, far);
    if (now) {
      by.gain.gain.setTargetAtTime(LOUD * near.share * carried(far).loud, t, SLIDES);
      by.side.pan.setTargetAtTime(-side * 0.7 * Math.min(1, far / WIDE), t, SLIDES);
      return;
    }
    if (busy || away()) return;
    busy = true;
    begin(near.stage, by)
      .catch((e: unknown) => {
        console.warn("the stage is silent", String(e));
        song += 1;
      })
      .finally(() => {
        setTimeout(() => {
          busy = false;
        }, NEXT * 1000);
      });
  };
};
