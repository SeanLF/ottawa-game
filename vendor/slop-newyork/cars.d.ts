import type { BufferGeometry, MeshStandardNodeMaterial } from "three/webgpu";

type BodySpec = {
  wheelRadius: number;
  wheelX: number;
  wheelZ: number;
};

export const CAR_PARTS: { SIGN: number; MIRROR: number };
export const BODY_SPECS: Record<"sedan" | "suv" | "taxi" | "pickup" | "van" | "minivan", BodySpec>;
export function buildCarGeometry(spec: BodySpec, includeWheels?: boolean): BufferGeometry;
export function buildSteerableWheelGeo(spec: BodySpec, side: -1 | 1): BufferGeometry;
export function createLoftedCarMaterial(spec: BodySpec): MeshStandardNodeMaterial;
export function createCarWheelMaterial(options: { instanced: true; wheelRadius: number }): MeshStandardNodeMaterial;
export function withCarSeed(style: number, seed: number): number;
