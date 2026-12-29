export interface Scanned {
  height?: number;
  rise?: number;
  measured?: number[];
}

export const levelled = <T extends Scanned>(parts: T[]): T[] => {
  const groups = new Map<number, T[]>();
  for (const p of parts) {
    if (p.height === undefined) continue;
    groups.set(p.height, [...(groups.get(p.height) ?? []), p]);
  }
  const down = new Map<number, number>();
  for (const [height, group] of groups) {
    const tops = group.map((p) => p.measured?.[2]).filter((v): v is number => v !== undefined);
    if (!tops.length) continue;
    const top = Math.max(...tops);
    if (height > top + 2) down.set(height, height - (top + 1));
  }
  return parts.map((p) => {
    if (p.height === undefined) return p;
    const drop = down.get(p.height);
    if (drop === undefined) return p;
    return {
      ...p,
      height: p.height - drop,
      ...(p.rise !== undefined && { rise: Math.max(1, p.rise - drop) }),
    };
  });
};

export interface SlopePart {
  shape?: string;
  eaves?: number;
  high?: number;
  height?: number;
  rise?: number;
}

export const backOfSlope = (part: SlopePart, faceTop: number, flatTop?: number): boolean => {
  const shape = (part.shape ?? "").toLowerCase();
  if (!["skillion", "gabled", "gable", "tilt"].includes(shape)) return false;
  const eaves = part.eaves ?? (part.high ?? part.height ?? 0) - (part.rise ?? 0);
  return faceTop > eaves + 0.05 || (flatTop !== undefined && faceTop > flatTop + 0.05);
};
