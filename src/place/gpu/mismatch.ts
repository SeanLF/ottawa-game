export interface Dressed {
  name: string;
  drawn: boolean;
  lost: boolean;
  picture: boolean;
  needs: ReadonlySet<string>;
  has: readonly string[];
}
const ORDINARY: ReadonlySet<string> = new Set(["position", "normal", "uv", "tangent", "color"]);
export const mismatches = ({ name, drawn, lost, picture, needs, has }: Dressed): string[] => {
  if (!drawn) return [`${name}: not drawn`];
  const lacks = [...needs].filter((a) => !has.includes(a)),
    unread = lost ? has.filter((a) => !ORDINARY.has(a) && !needs.has(a)) : [];
  return [
    ...(lost ? [`${name}: shader lost`] : []),
    ...(picture ? [`${name}: picture lost`] : []),
    ...(lacks.length ? [`${name}: shape has no ${lacks.sort().join(", ")}`] : []),
    ...(unread.length ? [`${name}: nobody reads ${unread.sort().join(", ")}`] : []),
  ];
};
