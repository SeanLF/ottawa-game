import { type PerspectiveCamera, Vector3 } from "three";
import type { Edges } from "../../base/core/body-collision.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { post } from "../../base/core/toast-queue.ts";
import { layers } from "../../base/core/world-settings.ts";
import { honours } from "../achievements/index.ts";
import { walled } from "../player/cover.ts";
import { meeting, meetings } from "./costumes.ts";
import { longEnough, looking, since, visible } from "./meeting-rules.ts";

interface Person {
  x: number;
  y: number;
  z: number;
  drawn?: string;
}
const watching = meetings.map((m) => ({ ...m, last: null as Person | null, next: null as Person | null, start: 0 }));
const byCut = new Map<string, (typeof watching)[number]>();
for (const m of watching) for (const cut of m.meet) byCut.set(cut, m);
const point = new Vector3(),
  from: [number, number, number] = [0, 0, 0],
  to: [number, number, number] = [0, 0, 0];
let previous = -Infinity,
  quiet = 0;
export const meet = (
  now: number,
  open: boolean,
  camera: PerspectiveCamera,
  speed: number,
  walls: readonly (Edges | undefined)[],
  crowd?: readonly Person[],
  parade?: readonly Person[],
): void => {
  const { met } = honours.get();
  if (now - previous < meeting.every) return;
  if (watching.every((m) => met.includes(m.id))) {
    previous = now;
    return;
  }
  if (looking(open && !document.hidden && layers().people, speed)) {
    from[0] = camera.position.x;
    from[1] = -camera.position.z;
    from[2] = camera.position.y;
    for (const people of [crowd, parade])
      if (people)
        for (const p of people) {
          const m = p.drawn && byCut.get(p.drawn);
          if (!m || met.includes(m.id) || (m.next && m.last !== p)) continue;
          to[0] = p.x;
          to[1] = p.y;
          to[2] = p.z + meeting.chest;
          point.set(p.x, to[2], -p.y).project(camera);
          if (visible(me.x - p.x, me.y - p.y, from[2] - to[2], point.x, point.y, point.z) && !walled(walls, from, to))
            m.next = p;
        }
  }
  const fresh: string[] = [];
  let title = "";
  for (const m of watching) {
    if (m.next) {
      m.start = since(m.last, m.next, m.start, previous, now);
      if (longEnough(m.start, now)) {
        fresh.push(m.id);
        title = m.says;
      }
    }
    m.last = m.next;
    m.next = null;
  }
  previous = now;
  if (!fresh.length) return;
  honours.meet(fresh);
  if (now >= quiet) {
    post({ title: fresh.length === 1 ? title : meeting.many });
    quiet = now + meeting.quiet;
  }
};
