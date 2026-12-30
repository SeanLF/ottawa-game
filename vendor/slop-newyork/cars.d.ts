import type { BufferGeometry, MeshStandardNodeMaterial, Node } from "three/webgpu";

type BodySpec = {
  interior: { seats: number[] };
  cabin: unknown;
  cargo?: unknown;
  wheelRadius: number;
  wheelX: number;
  wheelZ: number;
};

export const CAR_PARTS: { SIGN: number; MIRROR: number };
export const BODY_SPECS: Record<"sedan" | "suv" | "taxi" | "pickup" | "van" | "minivan", BodySpec>;
export function buildCarGeometry(spec: BodySpec, includeWheels?: boolean): BufferGeometry;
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
