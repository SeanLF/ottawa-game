export interface Rule {
  shape: RegExp;
  set: [name: string, value: string][];
  drop: string[];
}
/** Reads the _headers file of Cloudflare: an address, then its headers, each on a line of its own. A "!" takes one away again. */
export const rulesOf = (text: string): Rule[] => {
  const rules: Rule[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    if (!/^\s/.test(line)) {
      rules.push({
        shape: new RegExp(
          `^${line
            .trim()
            .replace(/[.+?^$()[\]\\{}|]/g, "\\$&")
            .replaceAll("*", ".*")}$`,
        ),
        set: [],
        drop: [],
      });
      continue;
    }
    const [, drop, name = "", value = ""] = /^\s+(!\s+)?([\w-]+)(?::\s*(.*))?$/.exec(line) ?? [],
      rule = rules.at(-1);
    if (!rule || !name || (!drop && !value)) throw new Error(`not a header: ${line}`);
    if (drop) rule.drop.push(name);
    else rule.set.push([name, value]);
  }
  return rules;
};
export const headersFor = (rules: readonly Rule[], path: string): Map<string, string> => {
  const all = new Map<string, string>();
  for (const { shape, set, drop } of rules)
    if (shape.test(path)) {
      for (const [name, value] of set) all.set(name, all.has(name) ? `${all.get(name)}, ${value}` : value);
      for (const name of drop) all.delete(name);
    }
  return all;
};
