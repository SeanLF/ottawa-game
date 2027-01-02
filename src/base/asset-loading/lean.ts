import made from "./lean.json" with { type: "json" };

const known = new Set<string>(made);
export const leanOf = (url: string): string => {
  const lean = url.replace("/models/", "/models/lean/");
  return known.has(lean) ? lean : url;
};
