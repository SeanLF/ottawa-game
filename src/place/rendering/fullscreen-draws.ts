export const OVER = "room over the street";
interface Drawn {
  object: { name: string; isQuadMesh?: boolean };
  material: { name: string };
}
export const covering = ({ object, material }: Drawn): boolean =>
  object.isQuadMesh === true || object.name === "Background.mesh" || material.name === OVER;
