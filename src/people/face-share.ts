const faces = new Map<string, object>();

export const faceOf = <P, H, T extends object>(first: P, head: H, make: (first: P, head: H) => T): T => {
  const had = faces.get("face") as T | undefined;
  if (had !== undefined) return had;
  const made = make(first, head);
  faces.set("face", made);
  return made;
};
