#!/usr/bin/env node
// Re-render every template in docs/screenshots/ (plus the before/after pair
// for the README hero if docs/before.html and docs/after.html exist).
// Needs Chrome or Edge on the machine; see tools/shoot.mjs.
//
//   node tools/shoot-all.mjs            # every template
//   node tools/shoot-all.mjs bar line   # only names that include "bar" or "line"

import { readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shoot } from './shoot.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TPL = join(ROOT, 'skills/chart-design/templates');
const OUT = join(ROOT, 'docs/screenshots');

const filters = process.argv.slice(2);
const keep = (name) => filters.length === 0 || filters.some((f) => name.includes(f));

const templates = readdirSync(TPL)
  .filter((f) => f.endsWith('.html'))
  .map((f) => f.replace(/\.html$/, ''))
  .filter(keep);

let problems = 0;
for (const name of templates) {
  try {
    const r = await shoot(join(TPL, `${name}.html`), join(OUT, `${name}.png`), { width: 1000, height: 200 });
    console.log(`${name.padEnd(24)} ${r.width}x${r.height}`);
    for (const p of r.problems) {
      problems++;
      console.error(`  ! ${p}`);
    }
  } catch (err) {
    problems++;
    console.error(`${name}: ${err.message}`);
  }
}

for (const extra of ['before', 'after']) {
  if (!keep(extra)) continue;
  try {
    const r = await shoot(join(ROOT, 'docs', `${extra}.html`), join(OUT, `${extra}.png`), { width: 900, height: 200 });
    console.log(`${extra.padEnd(24)} ${r.width}x${r.height}`);
    for (const p of r.problems) {
      problems++;
      console.error(`  ! ${p}`);
    }
  } catch (err) {
    problems++;
    console.error(`${extra}: ${err.message}`);
  }
}

if (problems > 0) {
  console.error(`\n${problems} problem(s) found.`);
  process.exitCode = 1;
} else {
  console.log(`\nAll clean. ${templates.length} template(s) rendered.`);
}
