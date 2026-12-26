import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TEMPLATES,
  parseDelimited,
  parseNumber,
  parsePeriod,
} from '../skills/chart-design/scripts/chartpick.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = join(ROOT, 'skills/chart-design/scripts/chartpick.ts');
const TPL = join(ROOT, 'skills/chart-design/templates');
const EXAMPLES = join(ROOT, 'examples');
const tmp = mkdtempSync(join(tmpdir(), 'chartpick-test-'));

function run(args: string[]) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
}

function pick(args: string[]) {
  const r = run([...args, '--json']);
  assert.equal(r.status, 0, `chartpick failed: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

function temp(name: string, body: string) {
  const p = join(tmp, name);
  writeFileSync(p, body);
  return p;
}

// ── the library and the templates stay in step ───────────────────────────────

test('every template in the library exists, and every template file is listed', () => {
  const files = readdirSync(TPL).filter((f) => f.endsWith('.html')).sort();
  assert.deepEqual(files, Object.keys(TEMPLATES).sort());
  assert.equal(files.length, 25);
});

test('templates are self-contained and carry an editable SPEC', () => {
  for (const f of readdirSync(TPL).filter((x) => x.endsWith('.html'))) {
    const html = readFileSync(join(TPL, f), 'utf8');
    assert.match(html, /const SPEC = \{/, `${f}: missing SPEC`);
    assert.match(html, /<svg id="chart"/, `${f}: missing chart svg`);
    assert.doesNotMatch(html, /__STEPS__|__VALUES__|TODO/, `${f}: placeholder left behind`);
    assert.doesNotMatch(html, /<script[^>]+src=/, `${f}: external script found`);
    assert.doesNotMatch(html, /<link[^>]+stylesheet/, `${f}: external stylesheet found`);
    // the only URL allowed is the SVG namespace
    assert.doesNotMatch(html.split('http://www.w3.org/2000/svg').join(''), /https?:\/\//, `${f}: external URL found`);
    // every other template ends its script with </script></body></html>
    assert.match(html.trim(), /<\/script>\s*<\/body>\s*<\/html>$/, `${f}: unexpected ending`);
  }
});

test('gallery, SKILL.md and the README stay in step with the library', () => {
  const gallery = readFileSync(join(ROOT, 'docs/gallery.html'), 'utf8');
  const skill = readFileSync(join(ROOT, 'skills/chart-design/SKILL.md'), 'utf8');
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  for (const name of Object.keys(TEMPLATES)) {
    const stem = name.replace(/\.html$/, '');
    assert.ok(gallery.includes(`['${stem}',`), `docs/gallery.html is missing ${stem}`);
    assert.ok(skill.includes('`' + name + '`'), `SKILL.md is missing ${name}`);
    assert.ok(readme.includes('`' + stem + '`'), `README.md is missing ${stem}`);
  }
});

test('plugin manifests parse and agree on the name', () => {
  const files = [
    '.claude-plugin/plugin.json',
    '.claude-plugin/marketplace.json',
    '.codex-plugin/plugin.json',
    '.agents/plugins/marketplace.json',
    'package.json',
    'skills/chart-design/scripts/package.json',
  ];
  for (const rel of files) {
    const data = JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
    if (rel !== 'skills/chart-design/scripts/package.json') assert.equal(data.name, 'chart-design', rel);
  }
  const plugin = JSON.parse(readFileSync(join(ROOT, '.claude-plugin/plugin.json'), 'utf8'));
  assert.equal(plugin.license, 'MIT');
  assert.equal(plugin.version, '1.0.0');
});

// ── parsers ──────────────────────────────────────────────────────────────────

test('parseNumber handles currency, percent, accounting negatives and refuses dates', () => {
  assert.deepEqual(parseNumber('1,234.5'), { v: 1234.5, pct: false });
  assert.deepEqual(parseNumber('$48.2'), { v: 48.2, pct: false });
  assert.deepEqual(parseNumber('12%'), { v: 12, pct: true });
  assert.deepEqual(parseNumber('(1,200)'), { v: -1200, pct: false });
  assert.deepEqual(parseNumber('-3.5'), { v: -3.5, pct: false });
  assert.deepEqual(parseNumber('($1,200)'), { v: -1200, pct: false });
  assert.deepEqual(parseNumber('-$5'), { v: -5, pct: false });
  assert.deepEqual(parseNumber('$-5'), { v: -5, pct: false });
  assert.deepEqual(parseNumber('($ 1,200.50)'), { v: -1200.5, pct: false });
  assert.deepEqual(parseNumber('£(1,200)'), { v: -1200, pct: false });
  assert.equal(parseNumber('2024-01'), null);
  assert.equal(parseNumber('hello'), null);
  assert.equal(parseNumber(''), null);
});

test('parseNumber rejects doubled signs and signed amounts inside parentheses', () => {
  // These used to strip one sign and let the regex accept the second, so "--5" read as +5.
  assert.equal(parseNumber('--5'), null);
  assert.equal(parseNumber('++5'), null);
  assert.equal(parseNumber('+-5'), null);
  assert.equal(parseNumber('- -5'), null);
  assert.equal(parseNumber('$- -5'), null);
  assert.equal(parseNumber('(-5)'), null);
  assert.equal(parseNumber('(-$5)'), null);
  // A single explicit sign still works on its own.
  assert.deepEqual(parseNumber('-5'), { v: -5, pct: false });
  assert.deepEqual(parseNumber('+5'), { v: 5, pct: false });
  assert.deepEqual(parseNumber('-12.5%'), { v: -12.5, pct: true });
});

test('parsePeriod reads the usual date shapes', () => {
  assert.equal(parsePeriod('2024-01-15', false)?.granularity, 'day');
  assert.equal(parsePeriod('2024-01', false)?.granularity, 'month');
  assert.equal(parsePeriod('2024 Q3', false)?.granularity, 'quarter');
  assert.equal(parsePeriod('Q1 2024', false)?.granularity, 'quarter');
  assert.equal(parsePeriod('Jan 2024', false)?.granularity, 'month');
  assert.equal(parsePeriod('Jan 15, 2024', false)?.granularity, 'day');
  assert.equal(parsePeriod('January 15, 2024', false)?.granularity, 'day');
  assert.equal(parsePeriod('15 Jan 2024', false)?.granularity, 'day');
  assert.equal(parsePeriod('Jan 32, 2024', false), null);
  assert.equal(parsePeriod('15/01/2024', false)?.granularity, 'day');
  // a bare four-digit number is only a year when the header hints at time
  assert.equal(parsePeriod('2024', false), null);
  assert.equal(parsePeriod('2024', true)?.granularity, 'year');
  assert.equal(parsePeriod('not a date', true), null);
});

test('parseDelimited handles quotes, embedded commas and CRLF', () => {
  const t = parseDelimited('name,note,value\r\n"North, East","said ""hi""",10\r\nSouth,,20\r\n');
  assert.deepEqual(t.header, ['name', 'note', 'value']);
  assert.deepEqual(t.rows, [
    ['North, East', 'said "hi"', '10'],
    ['South', '', '20'],
  ]);
});

test('parseDelimited sniffs semicolons and tabs', () => {
  assert.deepEqual(parseDelimited('a;b\n1;2\n').header, ['a', 'b']);
  assert.deepEqual(parseDelimited('a\tb\n1\t2\n').rows, [['1', '2']]);
});

// ── the example files ────────────────────────────────────────────────────────

test('sales-by-region: date + category + number becomes lines', () => {
  const r = pick([join(EXAMPLES, 'sales-by-region.csv')]);
  assert.equal(r.rows, 96);
  assert.equal(r.primary.template, 'templates/line-multi.html');
  assert.ok(r.columns.some((c: { name: string; kind: string }) => c.name === 'month' && c.kind === 'date'));
});

test('meeting-lengths: one number column becomes a histogram', () => {
  const r = pick([join(EXAMPLES, 'meeting-lengths.csv')]);
  assert.equal(r.primary.template, 'templates/histogram.html');
});

test('companies: three numbers per row becomes a bubble chart', () => {
  const r = pick([join(EXAMPLES, 'companies.csv')]);
  assert.equal(r.primary.template, 'templates/bubble.html');
});

test('ev-share: two year columns become a slope chart', () => {
  const r = pick([join(EXAMPLES, 'ev-share.csv')]);
  assert.equal(r.primary.template, 'templates/slope.html');
});

test('sectors.tsv: signed changes become diverging bars', () => {
  const r = pick([join(EXAMPLES, 'sectors.tsv')]);
  assert.equal(r.primary.template, 'templates/bar-diverging.html');
});

test('dev-salaries.json: three measures per language becomes a bubble chart', () => {
  const r = pick([join(EXAMPLES, 'dev-salaries.json')]);
  assert.equal(r.primary.template, 'templates/bubble.html');
});

// ── the main branches ────────────────────────────────────────────────────────

test('small category + number picks bars; short labels and few groups', () => {
  const f = temp('fruit.csv', 'fruit,share\nApples,40\nBananas,30\nCherries,20\nDates,10\n');
  assert.equal(pick([f]).primary.template, 'templates/bar.html');
});

test('share intent: 4 parts → donut, 6 parts → waffle, 8 parts → ranked bars', () => {
  const four = temp('four.csv', 'part,v\nA,40\nB,30\nC,20\nD,10\n');
  assert.equal(pick([four, '--intent', 'share']).primary.template, 'templates/donut.html');
  const six = temp('six.csv', 'part,v\nA,22\nB,19\nC,17\nD,15\nE,14\nF,13\n');
  assert.equal(pick([six, '--intent', 'share']).primary.template, 'templates/waffle.html');
  const eight = temp('eight.csv', 'part,v\nA,20\nB,16\nC,14\nD,12\nE,11\nF,10\nG,9\nH,8\n');
  assert.equal(pick([eight, '--intent', 'share']).primary.template, 'templates/bar-ranked.html');
});

test('long names flip bars horizontal', () => {
  const f = temp('long.csv', 'country,value\nUnited Kingdom,10\nUnited States,12\nNew Zealand,8\nSouth Africa,6\n');
  assert.equal(pick([f]).primary.template, 'templates/bar-ranked.html');
});

test('a handful of dates is a column chart; a year of months is a line', () => {
  const few = temp('few.csv', 'year,value\n2023,10\n2024,12\n2025,15\n');
  assert.equal(pick([few]).primary.template, 'templates/bar.html');
  let body = 'month,value\n';
  for (let m = 1; m <= 12; m++) body += `2025-${String(m).padStart(2, '0')},${100 + m * 3}\n`;
  const many = temp('months.csv', body);
  assert.equal(pick([many]).primary.template, 'templates/line.html');
});

test('date + many groups: small multiples; three groups share: stacked areas', () => {
  let body = 'week,channel,visits\n';
  const channels = Array.from({ length: 10 }, (_, i) => `channel_${i + 1}`);
  for (let w = 1; w <= 8; w++) {
    for (const c of channels) body += `2025-W${String(w).padStart(2, '0')},${c},${100 + w * 5 + c.length * 3}\n`;
  }
  const wide = temp('channels.csv', body);
  assert.equal(pick([wide]).primary.template, 'templates/line-small-multiples.html');

  let share = 'week,channel,visits\n';
  for (let w = 1; w <= 8; w++) {
    share += `2025-W${String(w).padStart(2, '0')},Search,${40 + w}\n`;
    share += `2025-W${String(w).padStart(2, '0')},Direct,${35 - w}\n`;
    share += `2025-W${String(w).padStart(2, '0')},Social,${25}\n`;
  }
  const shareFile = temp('share-channels.csv', share);
  assert.equal(pick([shareFile, '--intent', 'share']).primary.template, 'templates/area-stacked.html');
  assert.equal(pick([shareFile]).primary.template, 'templates/line-multi.html');
});

test('two numbers over 25 rows: scatter, with a correlation and a label hint', () => {
  let body = 'city,income,rent\n';
  for (let i = 1; i <= 25; i++) body += `City ${i},${30 + i * 2},${800 + i * 55 + (i % 4) * 40}\n`;
  const f = temp('cities.csv', body);
  const r = pick([f]);
  assert.equal(r.primary.template, 'templates/scatter.html');
  assert.ok(r.rules.some((x: string) => x.includes('"city" names each row')), 'expected label hint');
  assert.ok(r.primary.why.some((x: string) => x.includes('Pearson r')), 'expected correlation');
});

test('category + two numbers: slope for years, dumbbell otherwise', () => {
  const years = temp('years.csv', 'team,2020,2025\nAlpha,12,20\nBeta,18,22\nGamma,9,17\nDelta,25,28\nEpsilon,14,14\n');
  assert.equal(pick([years]).primary.template, 'templates/slope.html');
  const generic = temp('generic.csv', 'product,price,cost\nA,120,80\nB,90,70\nC,150,95\nD,60,42\nE,200,140\n');
  assert.equal(pick([generic]).primary.template, 'templates/dumbbell.html');
});

test('two categories + one number: heatmap when the grid is sane', () => {
  let body = 'region,quarter,score\n';
  for (const r of ['North', 'South', 'East', 'West', 'Central']) {
    for (let q = 1; q <= 6; q++) body += `${r},Q${q},${50 + r.length * 3 + q * 4}\n`;
  }
  const f = temp('grid.csv', body);
  assert.equal(pick([f]).primary.template, 'templates/heatmap.html');
});

test('wide format with five year columns: small multiples', () => {
  let body = 'country,2021,2022,2023,2024,2025\n';
  for (let i = 1; i <= 12; i++) body += `Country ${i},${2 + i},${3 + i},${2 + i},${4 + i},${3 + i}\n`;
  const f = temp('inflation-wide.csv', body);
  const r = pick([f]);
  assert.equal(r.primary.template, 'templates/line-small-multiples.html');
  assert.match(r.relationship, /Wide format/);
});

test('funnel intent on ordered stages', () => {
  const f = temp('funnel.csv', 'stage,users\nPricing page,10000\nStarted trial,4200\nFirst project,1500\nPaid,310\n');
  assert.equal(pick([f, '--intent', 'funnel']).primary.template, 'templates/funnel.html');
});

test('JSON input as { columns, rows } and as objects both work', () => {
  const cols = temp('cols.json', JSON.stringify({ columns: ['quarter', 'value'], rows: [['2024 Q1', 10], ['2024 Q2', 12], ['2024 Q3', 14], ['2024 Q4', 13], ['2025 Q1', 15]] }));
  assert.equal(pick([cols]).primary.template, 'templates/line.html');
  const objs = temp('objs.json', JSON.stringify([
    { stage: 'A', users: 500 }, { stage: 'B', users: 300 }, { stage: 'C', users: 120 },
  ]));
  assert.equal(pick([objs]).primary.template, 'templates/bar.html');
});

test('quoted fields with commas and missing cells do not break column reading', () => {
  const f = temp('quoted.csv', 'name,value\n"North, East",10\n"South",\nWest,30\n');
  const r = pick([f]);
  assert.equal(r.primary.template, 'templates/bar.html');
  assert.ok(r.rules.some((x: string) => x.includes('missing value')));
});

test('accounting negatives in a currency column still read as numbers', () => {
  const f = temp('pnl.csv', 'region,profit\nNorth,"($1,200)"\nSouth,$800\nEast,-$450\nWest,$1,050\n');
  const r = pick([f]);
  const profit = r.columns.find((c: { name: string }) => c.name === 'profit');
  assert.equal(profit.kind, 'number');
  assert.equal(profit.min, -1200);
  assert.equal(r.primary.template, 'templates/bar-diverging.html');
});

test('month-name dates with a day (Jan 15, 2024) read as dates, not groups', () => {
  const f = temp(
    'us-dates.csv',
    'Date,Revenue\n"Jan 15, 2024",1200\n"Feb 15, 2024",1350\n"Mar 15, 2024",1500\n"Apr 15, 2024",1600\n"May 15, 2024",1750\n',
  );
  const r = pick([f]);
  const date = r.columns.find((c: { name: string }) => c.name === 'Date');
  assert.equal(date.kind, 'date');
  assert.equal(date.granularity, 'day');
  assert.equal(date.first, 'Jan 15, 2024');
  assert.equal(date.last, 'May 15, 2024');
  assert.equal(r.primary.template, 'templates/line.html');
});

test('impossible calendar days are rejected instead of rolling into the next month', () => {
  assert.equal(parsePeriod('2024-02-31', false), null);
  assert.equal(parsePeriod('2023-02-29', false), null);
  assert.equal(parsePeriod('2024-04-31', false), null);
  assert.equal(parsePeriod('Feb 30, 2024', false), null);
  assert.equal(parsePeriod('31 Apr 2024', false), null);
  assert.equal(parsePeriod('31/02/2024', false), null);
  // the real leap day still parses
  assert.equal(parsePeriod('2024-02-29', false)?.granularity, 'day');
  // one bad row in a date column becomes a missing cell, not a March point
  const f = temp(
    'bad-day.csv',
    'Date,Revenue\n2024-01-31,10\n2024-02-29,11\n2024-03-31,14\n2024-04-30,16\n2024-05-31,19\n2024-06-30,21\n2024-07-31,23\n2024-02-31,12\n',
  );
  const r = pick([f]);
  const date = r.columns.find((c: { name: string }) => c.name === 'Date');
  assert.equal(date.kind, 'date');
  assert.equal(date.first, '2024-01-31');
  assert.equal(date.last, '2024-07-31');
});

test('ISO timestamps read as dates and keep their time-of-day order', () => {
  // parsePeriod: the instant keeps the time of day and normalizes the zone to UTC.
  assert.equal(parsePeriod('2024-01-15T10:30:00Z', false)?.granularity, 'day');
  assert.equal(parsePeriod('2024-01-15T10:30:00Z', false)?.t, Date.UTC(2024, 0, 15, 10, 30));
  assert.equal(parsePeriod('2024-01-15 10:30', false)?.t, Date.UTC(2024, 0, 15, 10, 30));
  assert.equal(parsePeriod('2024-01-15T10:30:00.250Z', false)?.t, Date.UTC(2024, 0, 15, 10, 30, 0, 250));
  assert.equal(parsePeriod('2024-01-15T10:30:00+02:00', false)?.t, Date.UTC(2024, 0, 15, 8, 30));
  assert.equal(parsePeriod('2024-01-15T10:30:00-0500', false)?.t, Date.UTC(2024, 0, 15, 15, 30));
  assert.equal(parsePeriod('2024-02-31T10:00:00Z', false), null);
  assert.equal(parsePeriod('2024-01-15T24:00:00Z', false), null);
  assert.equal(parsePeriod('2024-01-15T10:30:00+25:00', false), null);

  // A timestamp column is a time axis, not ten groups: line chart, not ranked bars.
  const f = temp(
    'events.csv',
    'timestamp,signups\n2024-01-15T10:30:00Z,120\n2024-01-16T10:30:00Z,135\n2024-01-17T10:30:00Z,128\n2024-01-18T10:30:00Z,150\n2024-01-19T10:30:00Z,162\n2024-01-20T10:30:00Z,170\n',
  );
  const r = pick([f]);
  const ts = r.columns.find((c: { name: string }) => c.name === 'timestamp');
  assert.equal(ts.kind, 'date');
  assert.equal(ts.granularity, 'day');
  assert.equal(ts.first, '2024-01-15T10:30:00Z');
  assert.equal(ts.last, '2024-01-20T10:30:00Z');
  assert.equal(r.primary.template, 'templates/line.html');
});

// ── CLI manners ──────────────────────────────────────────────────────────────

test('--help and --list exit cleanly', () => {
  const h = run(['--help']);
  assert.equal(h.status, 0);
  assert.match(h.stdout, /chartpick — pick the right chart/);
  const l = run(['--list']);
  assert.equal(l.status, 0);
  for (const t of Object.keys(TEMPLATES)) assert.ok(l.stdout.includes(t), `--list misses ${t}`);
});

test('missing files, empty files and numberless files fail with a readable message', () => {
  const missing = run([join(tmp, 'does-not-exist.csv')]);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /could not find/);

  const empty = temp('empty.csv', 'a,b\n');
  const r1 = run([empty]);
  assert.equal(r1.status, 1);
  assert.match(r1.stderr, /no data rows/);

  const nonum = temp('text.csv', 'name,note\nA,hello\nB,world\nC,fine\n');
  const r2 = run([nonum]);
  assert.equal(r2.status, 1);
  assert.match(r2.stderr, /No number column/);
});

test('bad --intent is rejected with the list of valid ones', () => {
  const r = run([join(EXAMPLES, 'sectors.tsv'), '--intent', 'nonsense']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--intent must be one of/);
});

test('unknown short options are rejected instead of being read as file names', () => {
  const single = run(['-x']);
  assert.equal(single.status, 2);
  assert.match(single.stderr, /unknown option -x/);

  const mixed = run(['-j', join(EXAMPLES, 'sectors.tsv')]);
  assert.equal(mixed.status, 2);
  assert.match(mixed.stderr, /unknown option -j/);
});

test('prose output carries the headline, the template and the rules', () => {
  const r = run([join(EXAMPLES, 'sales-by-region.csv')]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Make this\s+templates\/line-multi\.html/);
  assert.match(r.stdout, /Keep in mind/);
  assert.match(r.stdout, /Next: copy that template/);
});
