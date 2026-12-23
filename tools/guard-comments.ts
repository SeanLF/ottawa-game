import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'comment-parser';
import { parseSync } from 'oxc-parser';

const directive =
  /^\s*(biome-ignore(-all|-start|-end)?\s|@ts-expect-error\b|@ts-check\b|@vitest-environment\s|\/\s*<reference\s)/;
const named = new Set(['param', 'template', 'typedef', 'property', 'prop', 'callback']);
const nameless = new Set(['type', 'returns', 'return', 'this', 'satisfies', 'enum', 'extends', 'implements']);

export function allowedScript(type: string, value: string): boolean {
  if (directive.test(value)) return true;
  if (type !== 'Block' || !value.startsWith('*')) return false;
  const [block] = parse(`/*${value}*/`);
  if (!block || block.description || !block.tags.length) return false;
  return block.tags.every((t) => {
    if (t.tag === 'import') return true;
    if (named.has(t.tag)) return !t.description;
    return nameless.has(t.tag) && !t.name && !t.description;
  });
}

const tokenize = `
import json, re, sys, tokenize
ok = re.compile(r"#\\s*(noqa\\b|type:\\s*ignore|ruff:|fmt:|pyright:)")
out = []
for path in sys.argv[1:]:
    with open(path, "rb") as f:
        for t in tokenize.tokenize(f.readline):
            if t.type == tokenize.COMMENT and not ok.match(t.string) and not (t.start[0] == 1 and t.string.startswith("#!")):
                out.append([path, t.start[0], t.string])
print(json.dumps(out))
`;

type Found = { path: string; line: number; text: string };

function scan(): Found[] {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
    .split('\n')
    .filter((f) => /\.(js|mjs|ts|py)$/.test(f) && !f.startsWith('site/js/vendor/') && existsSync(f));
  const python = files.filter((f) => f.endsWith('.py'));
  const fromPython: [string, number, string][] = python.length
    ? JSON.parse(execFileSync('python3', ['-c', tokenize, ...python], { encoding: 'utf8' }))
    : [];
  const fromScripts = files
    .filter((f) => !f.endsWith('.py'))
    .flatMap((path) => {
      const source = readFileSync(path, 'utf8');
      return parseSync(path, source)
        .comments.filter((c) => !allowedScript(c.type, c.value))
        .map((c) => ({ path, line: source.slice(0, c.start).split('\n').length, text: c.value.trim() }));
    });
  return [...fromScripts, ...fromPython.map(([path, line, text]) => ({ path, line, text: text.trim() }))];
}

export function compare<T extends { text: string }>(found: T[], baseline: string[]) {
  const unused = [...baseline];
  const added = found.filter((f) => {
    const at = unused.indexOf(f.text);
    if (at < 0) return true;
    unused.splice(at, 1);
    return false;
  });
  return { added, gone: unused };
}

function main() {
  const file = 'tools/comments-baseline.json';
  const found = scan();
  const save = (texts: string[]) => writeFileSync(file, `${JSON.stringify(texts.sort(), null, 2)}\n`);
  if (!existsSync(file)) {
    console.error(`${file} is missing; restore it from git`);
    process.exit(1);
  }
  const baseline: string[] = JSON.parse(readFileSync(file, 'utf8'));
  const { added, gone } = compare(found, baseline);
  if (process.argv.includes('--prune')) {
    const kept = [...baseline];
    for (const text of gone) kept.splice(kept.indexOf(text), 1);
    save(kept);
    console.log(`pruned ${gone.length} from the baseline`);
  }
  for (const f of added) console.error(`${f.path}:${f.line}: comment: ${f.text.slice(0, 60)}`);
  if (added.length) console.error('No comments: the why goes in the commit message, a rule in a test or type.');
  const stale = process.argv.includes('--prune') ? 0 : gone.length;
  if (stale)
    console.error(`${stale} baseline entries no longer exist: run \`mise run comments -- --prune\` and commit it.`);
  if (added.length || stale) process.exit(1);
}

if (import.meta.main) main();
