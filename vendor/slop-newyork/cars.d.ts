import type { BufferGeometry, MeshStandardNodeMaterial, Node } from "three/webgpu";

type BodySpec = {
  interior: { seats: number[]; bulkhead?: number; drop?: number; wheel?: { radius: number; up: number; ahead: number } };
  cabin: { cowl: number; deck: number; rail: number[]; inset: number };
  cargo?: unknown;
  wheelRadius: number;
  wheelX: number;
  wheelZ: number;
  sill: number[][];
};

export const CAR_PARTS: { BODY: number; WINDOW: number; TRIM: number; SIGN: number; MIRROR: number };
export const BODY_SPECS: Record<"sedan" | "suv" | "taxi" | "pickup" | "van" | "minivan", BodySpec>;
export type CabinRim = [station: number, points: [x: number, y: number, z: number][]][];
export function buildCarGeometry(
  spec: BodySpec,
  includeWheels?: boolean,
  fit?: (rim: CabinRim) => BufferGeometry,
): BufferGeometry;
export function buildSteerableWheelGeo(spec: BodySpec, side: -1 | 1): BufferGeometry;
export function buildLightbarGeometry(spec: BodySpec): BufferGeometry;
export function carSeats(spec: BodySpec): { y: number; z: number; left: number; right: number }[];
export function carCabin(spec: BodySpec, z: number): { beltY: number; roofY: number; halfWidth: number; deck: number; cowl: number };
export function createLoftedCarMaterial(
  spec: BodySpec,
  fixedColorHex?: number | null,
  coatPaint?: (plain: Node<"vec3">, p: Node<"vec3">, n: Node<"vec3">, tone: Node<"float">) => Node<"vec3">,
  clearable?: boolean,
): MeshStandardNodeMaterial;
export function createCarWheelMaterial(options: { instanced: true; wheelRadius: number }): MeshStandardNodeMaterial;
export function withCarSeed(style: number, seed: number): number;
