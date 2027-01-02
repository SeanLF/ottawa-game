import type { Material } from "three";
import { checkedLook, identified, type MaterialName } from "../../contracts/material-looks.ts";

export const declaredLook = (material: Material): MaterialName | undefined => {
  const name: unknown = material.userData.materialLook;
  return name === undefined ? undefined : checkedLook(name);
};

export const named = <M extends Material>(name: MaterialName, material: M): M => {
  Object.assign(material.userData, identified(name));
  material.name = name;
  return material;
};

export const keyed = <M extends Material>(name: MaterialName, material: M): M => {
  Object.assign(material.userData, identified(name));
  material.customProgramCacheKey = () => name;
  return material;
};
