export type Kind =
  | "ground"
  | "road"
  | "paving"
  | "house"
  | "piece"
  | "masonry"
  | "brick"
  | "roof"
  | "thing"
  | "placed"
  | "leaf"
  | "bark"
  | "shrub"
  | "blade"
  | "glass"
  | "glow"
  | "water"
  | "fountain"
  | "line"
  | "sign"
  | "flag"
  | "cover"
  | "none"
  | "plain";
export interface Known {
  key: string;
  type: string;
  picture?: boolean;
  has: (attribute: string) => boolean;
}
const ROWS: readonly (readonly [RegExp, Kind])[] = [
  [/^low-(turf|core)$/, "blade"],
  [/^(tree-flat|low-|bank|rink$)/, "none"],
  [/^ground$/, "ground"],
  [/^(deck|lane|track)$/, "road"],
  [/^paving /, "paving"],
  [/^nordic /, "house"],
  [/^(masonry|shore)$/, "masonry"],
  [/^(wall|beam)$/, "brick"],
  [/^roofAir2$/, "roof"],
  [/^furniture$/, "thing"],
  [/^placed /, "placed"],
  [/^leaf-/, "leaf"],
  [/^wood-/, "bark"],
  [/^shrub/, "shrub"],
  [/^(houseglass|partglass|pane|clearpane)$/, "glass"],
  [/^lampglass$/, "glow"],
  [/^water$/, "water"],
  [/^fountain (stone|water|falls)$/, "fountain"],
  [/^(line|mark)$/, "line"],
  [/^sign$/, "sign"],
  [/^country flag$/, "flag"],
  [/^covers$/, "cover"],
];
const SHADER = /^(Raw)?ShaderMaterial$/,
  STONY =
    /brick|stone|rock|granite|concrete|stucco|render|plaster|gravel|slate|shingle|wood|timber|plank|housewall|partsolid/;
export const kindOf = ({ key, type, picture, has }: Known): Kind => {
  if (type === "ShadowMaterial" || SHADER.test(type)) return "none";
  const row = ROWS.find(([word]) => word.test(key));
  if (row) return row[1];
  if (has("tree") && has("kind")) return has("part") ? "shrub" : "leaf";
  return !picture && has("color") && STONY.test(key) ? "piece" : "plain";
};
const PAIR = /vec2\((-?[\d.e]+), (-?[\d.e]+)\)/;
export const pairOf = (text: unknown, or: readonly [number, number]): readonly [number, number] => {
  const got = PAIR.exec(String(text));
  return got ? [Number(got[1]), Number(got[2])] : or;
};
