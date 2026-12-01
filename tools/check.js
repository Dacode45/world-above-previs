// Run the rule checker on levels and write the Studio specs.
// Usage: node tools/check.js <id> [<id> ...] | --all      (writes specs/<id>.md)
import fs from 'node:fs';
import { compile } from '../src/timeline.js';
import { check, summary } from '../src/checker.js';
import { specMarkdown } from '../src/spec.js';

const root = new URL('../', import.meta.url), read = p => JSON.parse(fs.readFileSync(new URL(p, root)));
const cal = read('calibration.json');
const ids = process.argv.includes('--all') ? read('levels/index.json').map(l => l.id) : process.argv.slice(2);
if (!ids.length) { console.error('usage: node tools/check.js <id>... | --all'); process.exit(2); }
fs.mkdirSync(new URL('specs/', root), { recursive: true });
for (const id of ids) {
  const tl = compile(read(`levels/${id}.json`), cal), report = check(tl), s = summary(report);
  fs.writeFileSync(new URL(`specs/${id}.md`, root), specMarkdown(tl, report));
  console.log(`${id}: ${s.errors} errors, ${s.warnings} warnings, ${tl.total.toFixed(2)} s`);
  for (const r of report) console.log(`  ${r.sev.padEnd(7)} ${r.rule.padEnd(8)} ${r.beat} step ${r.seg} ${r.verb} t=${r.t} ${r.geo || ''}: ${r.msg}`);
}
