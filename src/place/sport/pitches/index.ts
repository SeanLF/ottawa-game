import * as THREE from "three";
import { iceForms } from "../../../base/contracts/surfaces.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { uSeason } from "../../../base/core/shared-uniforms.ts";
import { world } from "../../../base/core/world-settings.ts";
import { kept } from "../rinks/ice-sheets.ts";
import type { Place } from "./pitch-lines.ts";
import { build, type Made } from "./pitch-meshes.ts";
import rules from "./pitches.json" with { type: "json" };
import table from "./places.json" with { type: "json" };

interface Known {
  place: Place;
  made: Made | null;
  wait: number;
}
const MILD = 0.3;
export const pitches = (scene: THREE.Scene, height: (x: number, y: number) => number | null) => {
  const all: Known[] = (table.places as unknown as Place[]).map((place) => ({ place, made: null, wait: 0 })),
    far = ({
      place: {
        at: [x, y],
      },
    }: Known) => Math.hypot(x - me.x, y - me.y);
  const shown = ({ rink }: Place) => !past() && !(rink && iceForms(uSeason.value.x));
  const summer = () => {
    const { month } = world.get();
    return month >= 5 && month <= 10;
  };
  const start = (known: Known, k: number, now: number): void => {
    const made = build(known.place, height);
    if (!made) {
      known.wait = now + rules.again;
      return;
    }
    made.group.name = "pitch";
    scene.add(made.group);
    known.made = made;
    const { box, posts, nets, spare } = made;
    kept.set(`pitch ${k}`, { box, posts, when: () => shown(known.place) && !(spare && summer()) });
    kept.set(`pitch net ${k}`, { box, posts: nets, when: () => shown(known.place) && uSeason.value.x < MILD });
  };
  const stop = (known: Known, k: number): void => {
    if (!known.made) return;
    scene.remove(known.made.group);
    known.made.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    known.made = null;
    kept.delete(`pitch ${k}`);
    kept.delete(`pitch net ${k}`);
  };
  let asked = -9;
  return (_: number, now: number): void => {
    for (const { place, made } of all)
      if (made) {
        made.group.visible = shown(place);
        if (made.spare) made.spare.visible = !summer();
      }
    if (now - asked <= rules.every && now >= asked) return;
    asked = now;
    let next = -1;
    for (const [k, known] of all.entries()) {
      const d = far(known);
      if (known.made) {
        if (d > rules.drop || past()) stop(known, k);
      } else if (
        d < rules.reach &&
        !past() &&
        (now >= known.wait || now < known.wait - rules.again) &&
        (next < 0 || d < far(all[next]))
      )
        next = k;
    }
    if (next >= 0) start(all[next], next, now);
  };
};
