import type { Frame } from "../../base/core/frame-phases.ts";
import { past } from "../../base/core/old-city-check.ts";
import { CELL, fresh, HALF, me } from "../../base/core/runtime-globals.ts";
import { tall } from "../../base/core/solid-registry.ts";
import limits from "../../base/idle-work/limits.json" with { type: "json" };
import { constrained, detailLevel, quality } from "../../base/quality/settings.ts";
import type { faces } from "../../life/people/faces.ts";
import type { landmarks } from "../../place/buildings/building-models/landmarks.ts";
import type { houses } from "../../place/buildings/houses/index.ts";
import { missing } from "../../place/buildings/old-town/surviving-buildings.ts";
import { roomy } from "../../place/ground/bridges/ramp-landings.ts";
import { type Block, tend } from "../../place/ground/city-blocks/block.ts";
import type { growth } from "../../place/ground/city-blocks/block-streaming.ts";
import type { terrain } from "../../place/ground/city-blocks/terrain.ts";
import type { placed } from "../../place/street/props/index.ts";
import type { player } from "../../play/player/player.ts";
import { askAgain, type Sight } from "../../play/player/survey-throttle.ts";
import type { shell } from "../app/city-editing-setup.ts";
import type { tell } from "../app/feedback-form.ts";
import type { chrome } from "./hud-mount.tsx";

const EVERY = 60;

export const surveying = ({ survey, stray }: { survey: () => Generator<void>; stray: () => void }) => {
  let awake = 0,
    surveyed: Sight | null = null,
    work: Generator<void> | undefined;
  return {
    due: ({ now, count }: Frame): void => {
      if (now <= awake) return;
      awake = now + EVERY;
      stray();
      const sight: Sight = { x: me.x, y: me.y, look: me.look, frame: count };
      if (!work && askAgain(surveyed, sight)) {
        surveyed = sight;
        work = survey();
      }
    },
    advance: (): void => {
      if (work?.next().done) work = undefined;
    },
    whole: (): void => {
      work = undefined;
      const all = survey();
      while (!all.next().done);
    },
  };
};

type Marks = Awaited<ReturnType<typeof landmarks>>;
type Faces = Awaited<ReturnType<typeof faces>>;
type Look = (x: number, y: number) => number;
type Sights = { readonly now: readonly [Marks, unknown, Faces, unknown] | null };

interface Looked {
  city: Pick<ReturnType<typeof growth>, "grow" | "again" | "forget">;
  rest: () => boolean;
  put: ReturnType<typeof shell>;
  sunk: readonly { visible: boolean }[];
  walker: Pick<ReturnType<typeof player>, "drift" | "trip">;
  sights: Sights;
  quiet: () => boolean;
  ask: (ahead: { x: number; y: number }, look: Look) => void;
  open: () => boolean;
}

const begins = ({ city, rest, put, sunk, walker, sights, quiet, ask, open }: Looked): Look => {
  city.grow(rest());
  put.books.settle(city.again);
  for (const g of sunk) g.visible = !past();
  const [vx, vy] = walker.drift(),
    ahead = { x: me.x + vx * limits.lookAheadSeconds, y: me.y + vy * limits.lookAheadSeconds };
  const target = walker.trip() ?? ahead;
  const look: Look = (x, y) =>
    Math.min(Math.hypot(x - me.x, y - me.y), constrained() ? Infinity : Math.hypot(x - target.x, y - target.y));
  sights.now?.[0].show(put.books.hidden, (mark) => past(mark.mx, mark.my) && missing(mark), {
    fine: open() && detailLevel() !== "low",
    spread: quiet(),
    look,
  });
  ask(target, look);
  return look;
};

interface Placed {
  land: ReturnType<typeof terrain>;
  props: Pick<ReturnType<typeof placed>, "show">;
  inDoors: () => boolean;
}

const finds = ({ land, inDoors }: Placed): void => {
  if (!inDoors() && me.lift < 3 && (fresh ? !roomy(land.solid, me.x, me.y) : land.solid(me.x, me.y)))
    [me.x, me.y] = land.clearSpot(me.x, me.y);
};

interface Houses {
  ui: Pick<ReturnType<typeof chrome>, "tick">;
  look: Pick<typeof tell, "look">["look"];
  sights: Sights;
  open: () => boolean;
  ageing: () => void;
  homes: ReturnType<typeof houses>;
  stand: () => ReadonlyMap<string, Block>;
}

const houseSome = ({ ui, look, sights, open, ageing, homes, stand }: Houses): void => {
  ui.tick();
  look();
  sights.now?.[2].show(me.x, me.y);
  for (let k = 0; k < (open() ? 1 : 9); k += 1) {
    ageing();
    homes.show(stand(), me.x, me.y, me.lift);
  }
};

interface Tended {
  land: ReturnType<typeof terrain>;
  blocks: ReadonlyMap<string, Block>;
  homes: ReturnType<typeof houses>;
  sights: Sights;
  open: () => boolean;
  quiet: () => boolean;
}

const ahead = (blocks: ReadonlyMap<string, Block>, look: Look, spread: boolean): Block | undefined => {
  let found: Block | undefined,
    best = quality().reach;
  const dx = Math.cos(me.look),
    dy = Math.sin(me.look);
  if (!spread) return found;
  for (const tile of blocks.values()) {
    if (tile.fine) continue;
    const x = tile.i * CELL + HALF,
      y = tile.j * CELL + HALF,
      distance = look(x, y);
    if (distance < best && (x - me.x) * dx + (y - me.y) * dy > -HALF) {
      best = distance;
      found = tile;
    }
  }
  return found;
};

const tends = ({ land, blocks, homes, sights, open, quiet }: Tended, look: Look): void => {
  const budget = { left: open() ? 1 : 4 },
    airTile = ahead(blocks, look, quiet());
  for (const t of blocks.values()) {
    tend(t, Math.hypot(t.i * CELL + HALF - me.x, t.j * CELL + HALF - me.y, me.lift), me, {
      solid: land.solid,
      covers: sights.now?.[2].covers ?? (() => false),
      fronts: homes,
      budget,
      airAhead: t === airTile || (!constrained() && look(t.i * CELL + HALF, t.j * CELL + HALF) < limits.airAhead),
    });
  }
};

export const surveyor = (
  parts: Looked &
    Placed &
    Houses &
    Tended & {
      floorAt: (x: number, y: number) => number | null;
      nordics: () => { show: (x: number, y: number, lift: number) => void } | null;
      paved: () => { show: () => void } | null;
      stuff: { readonly now: { step: () => void } | null };
      next: () => void;
    },
): (() => Generator<void>) => {
  const { city, sights, land, put, floorAt, props, nordics, paved, stuff, next } = parts;
  let placing = true;
  return function* survey(): Generator<void> {
    const look = begins(parts);
    yield;
    sights.now?.[0].firm(land.height);
    tall.settle(me.x, me.y, (land.height(me.x, me.y) ?? 0) + me.lift);
    put.step(floorAt);
    yield;
    props.show(me.x, me.y, me.lift);
    if (placing && !land.coming(me.x, me.y)) {
      placing = false;
      finds(parts);
    }
    houseSome(parts);
    yield;
    nordics()?.show(me.x, me.y, me.lift);
    paved()?.show();
    stuff.now?.step();
    city.forget();
    yield;
    tends(parts, look);
    yield;
    next();
  };
};
