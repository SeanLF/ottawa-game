import type * as THREE from "three";
import { type Step, stepIn } from "../../../base/core/frame-phases.ts";
import { uni } from "../../../base/core/runtime-globals.ts";
import type { beaches } from "../../nature/beach/index.ts";
import type { far } from "../../nature/distance/index.ts";
import { forest } from "../../nature/plants/plants.ts";
import type { yards } from "../../nature/yards/index.ts";
import type { placed } from "../../street/props/index.ts";
import type { Block } from "./block.ts";
import type { gate } from "./stream.ts";

export const AT_ONCE = 10;

type Beyond = Awaited<ReturnType<typeof far>>;

export const scenery = ({
  camera,
  doors,
  props,
  beyond,
  gardens,
  sands,
  shown,
  groves,
  view,
  indoors,
  whole,
  trip,
  ready,
}: {
  camera: THREE.PerspectiveCamera;
  doors: ReturnType<typeof gate>;
  props: Pick<ReturnType<typeof placed>, "look">;
  beyond: { readonly now: Beyond | null };
  gardens: { readonly now: Pick<Awaited<ReturnType<typeof yards>>, "step"> | null };
  sands: { readonly now: Pick<Awaited<ReturnType<typeof beaches>>, "step"> | null };
  shown: () => readonly Block[];
  groves: () => Parameters<typeof forest>[1];
  view: { readonly up: number; readonly cast: Parameters<typeof forest>[2] };
  indoors: () => unknown;
  whole: () => boolean;
  trip: () => Parameters<Beyond["step"]>[2];
  ready: () => boolean;
}): Step[] => [
  {
    name: "forest",
    phase: "city",
    outdoors: true,
    when: doors.open,
    step: () => forest(camera, groves(), view.cast),
  },
  stepIn("city", "look", () => {
    const eye = (indoors() && !view.up) || whole() ? null : camera;
    doors.look(eye, view.cast);
    props.look(eye, view.cast);
  }),
  {
    name: "beyond",
    phase: "city",
    outdoors: true,
    step: ({ dt }) => beyond.now?.step(ready() ? dt : AT_ONCE, shown(), trip(), doors.ready, doors.open()),
  },
  { name: "gardens", phase: "city", outdoors: true, step: ({ calm }) => gardens.now?.step(calm) },
  { name: "beaches", phase: "city", outdoors: true, step: () => sands.now?.step(uni.uT.value) },
];
