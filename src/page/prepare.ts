import type { gate } from "../city/stream";
import type { far } from "../far";
import type { houses } from "../houses";
import { AT_ONCE } from "../city/scenery.ts";
import { input } from "../core/controls";
import { drain, still } from "../core/core";
import type { Block } from "../city/block";
import type { Buildings } from "../inside/buildings";

const UPLOAD = 18;

export const preparing = ({
  log,
  heaven,
  day,
  walker,
  sharpness,
  find,
  surveys,
  inDoors,
  safe,
  indoor,
  beyond,
  shown,
  doors,
  busy,
  grown,
  homes,
  reveal,
}: {
  log: () => { part: (name: string) => void };
  heaven: { tick: () => void };
  day: { shift: (dt: number, now: number) => void };
  walker: { step: (dt: number) => void; eye: () => number | undefined | null };
  sharpness: { fit: () => void };
  find: (now: number) => void;
  surveys: { whole: () => void };
  inDoors: () => boolean;
  safe: (name: string, part: () => void, otherwise: undefined) => void;
  indoor: () => Buildings | null;
  beyond: { readonly now: Pick<Awaited<ReturnType<typeof far>>, "step"> | null };
  shown: () => readonly Block[];
  doors: Pick<ReturnType<typeof gate>, "ready" | "step">;
  busy: { keys: () => Iterable<string> };
  grown: () => boolean;
  homes: Pick<ReturnType<typeof houses>, "state">;
  reveal: (raw: number, now: number, clock: number) => void;
}) => {
  const hall = (dt: number): void => {
    if (inDoors())
      safe(
        "mall",
        () => {
          indoor()?.step(dt, walker.eye() ?? 0, 0, []);
        },
        undefined,
      );
  };
  return (raw: number, dt: number, now: number, clock: number): void => {
    const from = performance.now();
    while (drain(1, Infinity) && performance.now() - from < UPLOAD);
    log().part("load");
    heaven.tick();
    day.shift(dt, now);
    input.read(still);
    walker.step(dt);
    sharpness.fit();
    find(now);
    surveys.whole();
    log().part("city");
    hall(dt);
    beyond.now?.step(AT_ONCE, shown(), null, doors.ready, true);
    log().part("beyond");
    doors.step(raw, busy.keys(), grown(), homes.state);
    log().part("gate");
    reveal(raw, now, clock);
  };
};
