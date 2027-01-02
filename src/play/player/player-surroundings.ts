import type * as THREE from "three";
import type { Box, Standing } from "../../base/core/body-collision.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import type { DeckWalls } from "../../place/ground/bridges/bridge-builder.ts";
import type { Block } from "../../place/ground/city-blocks/block.ts";
import type { Terrain } from "../../place/ground/city-blocks/terrain.ts";
import type { Footing } from "../rides/surface-needs.ts";
import type { Fade } from "./screen-fade.ts";

export interface Ways {
  blocks: Map<string, Block>;
  land: Terrain;
  foots: (x: number, y: number) => number | null;
  camera: THREE.PerspectiveCamera;
  mall: (x?: number, y?: number) => Inside | null;
  rides: () => Iterable<Standing<Box>>;
  named: (box: Box) => string;
  yields: (box: Box, dx: number, dy: number) => number;
  clashes?: (
    box: Box,
    him: { vx: number; vy: number; face: number; spin: number },
    at: { x: number; y: number },
    n: { x: number; y: number },
  ) => { vx: number; vy: number; spin: number } | null;
  decks: DeckWalls;
  people: () => Iterable<{ x: number; y: number; z?: number }>;
  walks: Promise<number[][]>;
  far: (x: number, y: number) => number | null;
  ready: (x: number, y: number) => boolean;
  fade: Fade;
  ice: (x: number, y: number) => number | null;
  paved: (x: number, y: number) => Footing | null | undefined;
}
