#!/usr/bin/env node
// chartpick.ts — look at a data file, say which chart to make and why.
//
// Zero dependencies. Runs on Node 23+ (native TypeScript) or Bun:
//   node skills/chart-design/scripts/chartpick.ts sales.csv
//   bun  skills/chart-design/scripts/chartpick.ts sales.csv --json
//   cat sales.csv | node skills/chart-design/scripts/chartpick.ts -
//
// Flags:
//   --json              machine-readable output (for agents)
//   --intent <name>     change | rank | share | compare | correlation |
//                       distribution | deviation | funnel | waterfall
//   --list              list the templates this tool knows about
//   --help              this text

import { readFileSync } from 'node:fs';
import { basename, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';

// ─────────────────────────────────────────────────────────────────────────────
//  The library, one line each. Keys must match files in ../templates/.
// ─────────────────────────────────────────────────────────────────────────────
const TEMPLATES: Record<string, string> = {
  'line.html': 'one measure over time, with its peak and latest value called out',
  'line-multi.html': 'two to five series over time, labelled at their right ends',
  'line-small-multiples.html': 'six or more series over time, one small panel each on a shared scale',
  'area-stacked.html': 'how a total splits into bands over time',
  'slope.html': 'two moments in time for five to nine items, with the movers showing',
  'bar.html': 'up to eight categories, short names, one highlighted',
  'bar-ranked.html': 'a ranked list with long names or past eight items',
  'lollipop.html': 'a long ranking (10 to 25 rows) that should feel light',
  'bar-stacked.html': 'totals over a few periods, split into their parts',
  'bar-100.html': 'a share that splits into parts over time',
  'waffle.html': 'one big share, made countable (100 squares)',
  'donut.html': 'three or four slices, never more',
  'treemap.html': 'part-to-whole with many unordered pieces',
  'waterfall.html': 'start value, the deltas that moved it, end value',
  'funnel.html': 'ordered stages where people drop off',
  'histogram.html': 'the distribution of one number across many rows',
  'box-plot.html': 'comparing the spread of a number across five or six groups',
  'scatter.html': 'two numbers per row, looking for a relationship',
  'connected-scatter.html': 'two measures following one thing through time',
  'bubble.html': 'scatter plus a third number shown as circle area',
  'heatmap.html': 'one number in a rows × columns grid (hours × days, and so on)',
  'calendar.html': 'one year of daily numbers, one square per day',
  'bar-diverging.html': 'values above and below zero, such as growth and decline',
  'dumbbell.html': 'two points per row, joined (before/after, us/them)',
  'bump.html': 'rank changes across a few moments, six or seven lines at most',
};

const INTENTS = ['change', 'rank', 'share', 'compare', 'correlation', 'distribution', 'deviation', 'funnel', 'waterfall'];

const HELP = `chartpick — pick the right chart before you draw anything.

Usage
  chartpick <file.csv|file.tsv|file.json|-> [options]

Options
  --intent <name>   tell it what you want to say when the data is ambiguous:
                    ${INTENTS.join(', ')}
  --json            print JSON instead of prose (for agents and scripts)
  --list            list the chart templates
  --help            this text

Input
  CSV, TSV or semicolon-separated text with a header row, an array of JSON
  objects, or { "columns": [...], "rows": [[...]] }. Use "-" to read stdin.

How it reads columns
  Dates: 2024-01-15, 2024-01-15T10:30:00Z, 2024-01, 2024 Q3, Jan 2024,
  Jan 15, 2024, 15 Jan 2024, and plain years when the column is called
  year / period / time. Numbers may carry $ € £ ¥ ₺ or %, and accounting
  negatives like (1,200) or ($1,200) read as negative.
  Everything else is a category, unless it is unique per row (then it is an
  id and gets ignored).`;

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────
type Kind = 'date' | 'number' | 'category' | 'id' | 'empty';

interface Column {
  name: string;
  kind: Kind;
  missing: number;
  nonMissing: number;
  // number columns
  nums?: (number | null)[];
  percent?: boolean;
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  negatives?: number;
  zeros?: number;
  // date columns
  times?: (number | null)[];
  firstLabel?: string;
  lastLabel?: string;
  granularity?: string;
  // category columns
  uniques?: string[];
  avgLen?: number;
}

interface Pick {
  template: string;
  name: string;
  why: string[];
}

interface Advice {
  relationship: string;
  primary: Pick;
  also: { template: string; note: string }[];
  avoid: { what: string; note: string }[];
  rules: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
//  Reading files
// ─────────────────────────────────────────────────────────────────────────────
function sniffDelimiter(text: string): string {
  const line = text.split(/\r?\n/).find((l) => l.trim() !== '') ?? '';
  let best = ',';
  let bestCount = 0;
  for (const d of ['\t', ';', ',']) {
    let count = 0;
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') inQ = !inQ;
      else if (ch === d && !inQ) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      best = d;
    }
  }
  return best;
}

function parseDelimited(input: string): { header: string[]; rows: string[][] } {
  let text = input;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const delim = sniffDelimiter(text);
  const records: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQ = false;

  const endRow = () => {
    row.push(field);
    field = '';
    if (row.some((c) => c.trim() !== '')) records.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQ = false;
      } else field += ch;
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === delim) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRow();
    } else field += ch;
  }
  if (field !== '' || row.length) endRow();

  const header = (records.shift() ?? []).map((h) => h.trim());
  if (header.length === 0) throw new Error('That file has no header row.');
  const width = header.length;
  const rows = records.map((r) => {
    const out = r.slice(0, width);
    while (out.length < width) out.push('');
    return out.map((c) => c.trim());
  });
  return { header, rows };
}

function fromJson(parsed: unknown): { header: string[]; rows: string[][] } {
  let arr: unknown = parsed;
  if (arr && typeof arr === 'object' && !Array.isArray(arr) && Array.isArray((arr as Record<string, unknown>).data)) {
    arr = (arr as Record<string, unknown>).data;
  }
  if (arr && typeof arr === 'object' && !Array.isArray(arr)) {
    const obj = arr as { columns?: unknown; rows?: unknown };
    if (Array.isArray(obj.columns) && Array.isArray(obj.rows)) {
      return {
        header: obj.columns.map(String),
        rows: obj.rows.map((r) =>
          (Array.isArray(r) ? r : []).map((v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)))
        ),
      };
    }
    throw new Error('JSON object should be { "columns": [...], "rows": [[...]] } or an array of objects.');
  }
  if (!Array.isArray(arr) || arr.length === 0) throw new Error('JSON input should be a non-empty array of objects.');
  if (Array.isArray(arr[0])) throw new Error('Rows are arrays without names. Use objects, or { "columns", "rows" }.');
  const keys: string[] = [];
  for (const item of arr) {
    if (item && typeof item === 'object') {
      for (const k of Object.keys(item as Record<string, unknown>)) if (!keys.includes(k)) keys.push(k);
    }
  }
  const rows = arr.map((item) => {
    const obj = (item ?? {}) as Record<string, unknown>;
    return keys.map((k) => {
      const v = obj[k];
      if (v == null) return '';
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    });
  });
  return { header: keys, rows };
}

function loadTable(file: string): { header: string[]; rows: string[][]; label: string } {
  let raw: string;
  try {
    raw = file === '-' ? readFileSync(0, 'utf8') : readFileSync(file, 'utf8');
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'ENOENT') throw new Error(`could not find "${file}". Check the path, or pass - to read from stdin.`);
    throw err;
  }
  const text = raw.replace(/^\uFEFF/, '');
  const trimmed = text.trimStart();
  const label = file === '-' ? 'stdin' : basename(file);
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      throw new Error(`That file starts like JSON but does not parse: ${(err as Error).message}`);
    }
    const t = fromJson(parsed);
    if (t.rows.length === 0) throw new Error('The JSON data has no rows.');
    return { ...t, label };
  }
  const t = parseDelimited(text);
  if (t.rows.length === 0) throw new Error('The file has a header but no data rows.');
  return { ...t, label };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Reading cells
// ─────────────────────────────────────────────────────────────────────────────
const MISSING = new Set(['', 'na', 'n/a', 'null', 'nil', 'none', '-', '–', '—']);

function parseNumber(raw: string): { v: number; pct: boolean } | null {
  let s = raw.trim();
  if (!s) return null;
  let pct = false;
  if (s.endsWith('%')) {
    pct = true;
    s = s.slice(0, -1).trim();
  }
  const dropCurrency = (x: string) => x.replace(/^[$€£¥₺]\s*/, '').replace(/\s*[$€£¥₺]$/, '');
  // Accounting negatives put the amount in parentheses, and the currency
  // symbol can sit outside or inside them: (1,200), (£1,200), ($1,200).
  let neg = false;
  s = dropCurrency(s);
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = dropCurrency(s.slice(1, -1).trim());
  }
  // A sign can come before or after the symbol: -$5, $-5, -$ 5. Only one:
  // a second sign ("--5") or a sign inside parentheses ("(-5)") is a typo.
  let sign = 1;
  if (/^[-+]/.test(s)) {
    if (neg) return null;
    sign = s[0] === '-' ? -1 : 1;
    s = dropCurrency(s.slice(1).trim());
  }
  // Thousands separators and stray spaces go; "1,5" becomes 15, which is the
  // price of not guessing locales. Use a dot for decimals.
  s = s.replace(/[,\s_]/g, '');
  if (!/^(\d+(\.\d+)?|\.\d+)([eE][-+]?\d+)?$/.test(s)) return null;
  const v = Number(s);
  if (!Number.isFinite(v)) return null;
  return { v: (neg ? -sign : sign) * v, pct };
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

interface Period {
  t: number;
  granularity: 'year' | 'quarter' | 'month' | 'week' | 'day';
  label: string;
}

// Date.UTC rolls impossible days over (Feb 31 becomes Mar 2, Apr 31 becomes
// May 1), which silently moves a typo to the wrong spot on the x axis. Round-
// trip the parts and refuse anything that is not a real calendar day.
function realDay(y: number, mo: number, d: number): boolean {
  if (mo < 1 || mo > 12 || d < 1) return false;
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

function parsePeriod(raw: string, yearHint: boolean): Period | null {
  const s = raw.trim();
  if (!s) return null;
  let m: RegExpMatchArray | null;

  // 2024-01-15 / 2024/1/5 / 2024.01.15
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) {
    const y = +m[1], mo = +m[2], d = +m[3];
    if (!realDay(y, mo, d)) return null;
    return { t: Date.UTC(y, mo - 1, d), granularity: 'day', label: s };
  }
  // 2024-01-15T10:30:00Z / 2024-01-15 10:30 / 2024-01-15T10:30:00.250+02:00
  // Timestamps are dates with a time of day: keep the instant so rows stay in
  // order, and treat the column as daily. Z, +02:00 and -0500 shift the instant
  // to UTC; a value with no zone is read as UTC.
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?\s?(Z|[+-]\d{2}:?\d{2})?$/i))) {
    const y = +m[1], mo = +m[2], d = +m[3];
    const hh = +m[4], mi = +m[5], ss = +(m[6] ?? 0);
    if (!realDay(y, mo, d) || hh > 23 || mi > 59 || ss > 59) return null;
    let t = Date.UTC(y, mo - 1, d, hh, mi, ss);
    if (m[7]) t += Math.floor(Number('0.' + m[7]) * 1000);
    if (m[8] && m[8].toUpperCase() !== 'Z') {
      const digits = m[8].slice(1).replace(':', '');
      const offHours = +digits.slice(0, 2), offMins = +digits.slice(2);
      if (offHours > 23 || offMins > 59) return null;
      t -= (m[8][0] === '-' ? -1 : 1) * (offHours * 60 + offMins) * 60000;
    }
    return { t, granularity: 'day', label: s };
  }
  // 15/01/2024 or 1/5/2024 (day and month are guessed if both could be either)
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) {
    let a = +m[1], b = +m[2];
    const y = +m[3];
    if (a > 12) [a, b] = [b, a];
    if (!realDay(y, a, b)) return null;
    return { t: Date.UTC(y, a - 1, b), granularity: 'day', label: s };
  }
  // 2024-01 / 2024/1
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})$/))) {
    const y = +m[1], mo = +m[2];
    if (mo < 1 || mo > 12) return null;
    return { t: Date.UTC(y, mo - 1, 1), granularity: 'month', label: s };
  }
  // 2024 Q3 / 2024-Q3 / Q3 2024 / Q3-2024
  if ((m = s.match(/^(\d{4})[-\s]?Q([1-4])$/i))) {
    const y = +m[1], q = +m[2];
    return { t: Date.UTC(y, (q - 1) * 3, 1), granularity: 'quarter', label: s };
  }
  if ((m = s.match(/^Q([1-4])[-\s]?(\d{4})$/i))) {
    const q = +m[1], y = +m[2];
    return { t: Date.UTC(y, (q - 1) * 3, 1), granularity: 'quarter', label: s };
  }
  // 2025-W07 / 2025W7 (ISO-ish weeks are close enough for an x order)
  if ((m = s.match(/^(\d{4})[-\s]?W(\d{1,2})$/i))) {
    const y = +m[1], w = +m[2];
    if (w < 1 || w > 53) return null;
    return { t: Date.UTC(y, 0, 1 + (w - 1) * 7), granularity: 'week', label: s };
  }
  // Jan 15, 2024 / January 15 2024 / Jan. 15th, 2024
  if ((m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/))) {
    const mo = MONTHS[m[1].toLowerCase()];
    const d = +m[2], y = +m[3];
    if (mo && realDay(y, mo, d)) return { t: Date.UTC(y, mo - 1, d), granularity: 'day', label: s };
    return null;
  }
  // 15 Jan 2024 / 15 January, 2024
  if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/))) {
    const mo = MONTHS[m[2].toLowerCase()];
    const d = +m[1], y = +m[3];
    if (mo && realDay(y, mo, d)) return { t: Date.UTC(y, mo - 1, d), granularity: 'day', label: s };
    return null;
  }
  // Jan 2024 / January-2024
  if ((m = s.match(/^([A-Za-z]{3,9})[-/\s]+(\d{4})$/))) {
    const mo = MONTHS[m[1].toLowerCase()];
    if (mo) return { t: Date.UTC(+m[2], mo - 1, 1), granularity: 'month', label: s };
    return null;
  }
  // 2024, only when the header says it is a time column
  if (yearHint && (m = s.match(/^(\d{4})$/))) {
    const y = +m[1];
    if (y >= 1900 && y <= 2100) return { t: Date.UTC(y, 0, 1), granularity: 'year', label: s };
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Column stats
// ─────────────────────────────────────────────────────────────────────────────
function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const rest = pos - lo;
  return sorted[lo + 1] !== undefined ? sorted[lo] + rest * (sorted[lo + 1] - sorted[lo]) : sorted[lo];
}

function inferColumns(header: string[], rows: string[][]): Column[] {
  const cols: Column[] = [];
  for (let j = 0; j < header.length; j++) {
    const name = header[j] || `column_${j + 1}`;
    const raw = rows.map((r) => r[j] ?? '');
    const present = raw.filter((c) => !MISSING.has(c.trim().toLowerCase()));
    const col: Column = { name, kind: 'empty', missing: raw.length - present.length, nonMissing: present.length };
    if (present.length === 0) {
      cols.push(col);
      continue;
    }
    const looksTime = /(^|[_\s-])(year|yr|date|month|quarter|week|day|time|period|created|updated)($|[_\s-])/i.test(name) || /^(year|yr|date|month|quarter|week|day|time|period)$/i.test(name);

    // dates first when they parse cleanly
    const periods = present.map((c) => parsePeriod(c, looksTime));
    const dateHits = periods.filter((p) => p !== null).length;
    if (dateHits / present.length >= 0.85 && !/^id$|_id$/i.test(name)) {
      col.kind = 'date';
      col.times = raw.map((c) => parsePeriod(c, looksTime)?.t ?? null);
      const parsed = periods.filter((p): p is Period => p !== null);
      let lo = parsed[0];
      let hi = parsed[0];
      for (const p of parsed) {
        if (p.t < lo.t) lo = p;
        if (p.t > hi.t) hi = p;
      }
      col.firstLabel = lo.label;
      col.lastLabel = hi.label;
      col.granularity = lo.granularity;
      cols.push(col);
      continue;
    }

    // numbers
    const numsParsed = present.map((c) => parseNumber(c));
    const numHits = numsParsed.filter((n) => n !== null).length;
    if (numHits / present.length >= 0.85) {
      const vals = raw.map((c) => parseNumber(c)?.v ?? null);
      const clean = vals.filter((v): v is number => v !== null);
      const sorted = clean.slice().sort((a, b) => a - b);
      const ints = sorted.every((v) => Number.isInteger(v));
      const uniqueNums = new Set(clean).size;
      const idish = /^id$|_id$|uuid|postal|zip|phone|code$/i.test(name);
      if (idish && uniqueNums === clean.length) {
        col.kind = 'id';
        cols.push(col);
        continue;
      }
      if (looksTime && ints && uniqueNums >= 3 && clean.every((v) => v >= 1900 && v <= 2100) && raw.every((c) => c === '' || /^\d{4}$/.test(c.trim()))) {
        // a "year" column that slipped past the date parser (e.g. sparse cells)
        col.kind = 'date';
        col.times = raw.map((c) => (c && /^\d{4}$/.test(c.trim()) ? Date.UTC(+c, 0, 1) : null));
        col.firstLabel = String(sorted[0]);
        col.lastLabel = String(sorted[sorted.length - 1]);
        col.granularity = 'year';
        cols.push(col);
        continue;
      }
      col.kind = 'number';
      col.nums = vals;
      col.percent = numsParsed.filter((n) => n?.pct).length / present.length >= 0.6;
      col.min = sorted[0];
      col.max = sorted[sorted.length - 1];
      col.mean = clean.reduce((s, v) => s + v, 0) / clean.length;
      col.median = quantile(sorted, 0.5);
      col.negatives = clean.filter((v) => v < 0).length;
      col.zeros = clean.filter((v) => v === 0).length;
      cols.push(col);
      continue;
    }

    // everything else is a category — unless it is an id (uuid, bare digits,
    // or a column named like one). A column that is unique per row but named
    // "country" is a label we want to keep, not an id.
    const uniq = [...new Set(present)];
    const idName = /^id$|_id$|uuid|postal|zip|phone|^code$/i.test(name);
    const idShape = present.every((v) => /^[0-9a-f]{8}-[0-9a-f-]{20,}$/i.test(v) || /^\d{3,}$/.test(v));
    if (uniq.length === present.length && present.length > 4 && (idName || idShape)) {
      col.kind = 'id';
      cols.push(col);
      continue;
    }
    col.kind = 'category';
    col.uniques = uniq;
    col.avgLen = present.reduce((s, c) => s + c.length, 0) / present.length;
    cols.push(col);
  }
  return cols;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Small formatting helpers
// ─────────────────────────────────────────────────────────────────────────────
function compact(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return `${trimNum(v / 1e9)}B`;
  if (a >= 1e6) return `${trimNum(v / 1e6)}M`;
  if (a >= 1e4) return `${trimNum(v / 1e3)}k`;
  if (a >= 100 || Number.isInteger(v)) return v.toLocaleString('en-US');
  return trimNum(v);
}
function trimNum(v: number): string {
  return String(Math.round(v * 100) / 100);
}
function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return 0;
  return num / Math.sqrt(dx * dy);
}

function makePick(template: string, why: string[]): Pick {
  if (!TEMPLATES[template]) throw new Error(`internal: unknown template ${template}`);
  return { template, name: TEMPLATES[template], why };
}

// ─────────────────────────────────────────────────────────────────────────────
//  The advice
// ─────────────────────────────────────────────────────────────────────────────
// Advice the reader should hear whatever branch we end up in: holes in the
// data, and the honest truth that two rows are not a chart.
function groundRules(cols: Column[], n: number): string[] {
  const out: string[] = [];
  for (const c of cols) {
    if (c.missing > 0 && (c.kind === 'number' || c.kind === 'date')) {
      out.push(`${c.missing} missing value${c.missing > 1 ? 's' : ''} in "${c.name}". Say so in the source line, or fill the gap before charting.`);
    }
  }
  if (n < 3) out.push(`Only ${n} rows. A chart may be overkill here — a sentence might do the job better.`);
  return out;
}

function recommend(cols: Column[], n: number, intent: string | null): Advice {
  const adv = recommendCore(cols, n, intent);
  adv.rules = [...groundRules(cols, n), ...adv.rules];
  return adv;
}

function recommendCore(cols: Column[], n: number, intent: string | null): Advice {
  const dates = cols.filter((c) => c.kind === 'date');
  const nums = cols.filter((c) => c.kind === 'number');
  const allCats = cols.filter((c) => c.kind === 'category');
  // a text column that is unique per row (country, company, city) is a label
  // for the points, not a grouping to chart by — but only once there are more
  // rows than a bar chart would ever show. Nine sectors with one number each
  // is a bar chart, not "nine labels".
  const labelCols = allCats.filter((c) => (c.uniques?.length ?? 0) === n && n > 20);
  const cats = allCats.filter((c) => !labelCols.includes(c));
  const labelHint = labelCols.length
    ? [`"${labelCols[0].name}" names each row — use it to label the handful of points or bars that carry the story, not all of them.`]
    : [];
  const rules: string[] = [];

  if (nums.length === 0) {
    throw new Error('No number column found. chart-design draws numbers; add a count or a measure and run again.');
  }

  const num0 = nums[0];
  const barRules = ['Bars encode length, so the value axis must start at zero.'];
  const lineRules = ['A line encodes position, not length, so the y axis does not need zero — but label the values the reader should leave with.'];

  const negativeNote = (c: Column) =>
    (c.negatives ?? 0) > 0 ? [`"${c.name}" has ${c.negatives} negative value${(c.negatives ?? 0) > 1 ? 's' : ''}: bars need a zero line, or use bar-diverging.html for change around zero.`] : [];
  const skewNote = (c: Column) => {
    if (c.max === undefined || c.median === undefined || c.min === undefined) return [];
    if (c.median > 0 && c.max > c.median * 3) {
      return [`"${c.name}" has a long tail: the biggest value (${compact(c.max)}) is more than three times the median (${compact(c.median)}). Say so, or annotate the median.`];
    }
    return [];
  };
  const manyCats = (c: Column, limit = 12) =>
    (c.uniques?.length ?? 0) > limit
      ? [`${c.uniques?.length} groups in "${c.name}". Do not colour them all: keep the five to seven that matter and roll the rest into "Other".`]
      : [];

  // ── wide format: one column per period ─────────────────────────────────────
  // sales.csv with columns "region, 2021, 2022, 2023" is still change over
  // time — the time just lives in the column names.
  const periodNums = nums
    .map((c) => ({ c, p: parsePeriod(c.name.trim(), true) }))
    .filter((x) => x.p !== null && /^(\d{4}|q[1-4][\s-]?\d{4}|\d{4}[\s-]?q[1-4]|[a-z]{3,9}[\s-]\d{4})$/i.test(x.c.name.trim()))
    .sort((a, b) => (a.p as Period).t - (b.p as Period).t);

  if (periodNums.length >= 2) {
    const pNames = periodNums.map((x) => x.c.name.trim());
    const first = pNames[0];
    const last = pNames[pNames.length - 1];
    const cat = labelCols[0] ?? cats[0];
    const k = cat ? cat.uniques?.length ?? 0 : n;
    if (cat && periodNums.length === 2 && k <= 9) {
      return {
        relationship: `Wide format: ${k} groups between "${first}" and "${last}"`,
        primary: makePick('slope.html', [
          `Each row is a group with a value in "${first}" and a value in "${last}". A slope chart puts both ends on one canvas.`,
        ]),
        also: [
          { template: 'dumbbell.html', note: 'horizontal version — better past nine groups or with long names' },
          { template: 'bar.html', note: 'only for the change on its own' },
        ],
        avoid: [{ what: 'two pies side by side', note: 'nobody can subtract slices by eye.' }],
        rules: [
          'Template note: slope.html wants data as { label, from, to } — rename the two period columns to from and to.',
          ...manyCats(cat, 9),
        ],
      };
    }
    if (k <= 6 && periodNums.length <= 5) {
      return {
        relationship: `Wide format: change over time across ${k} ${cat ? 'groups' : 'rows'} (${first} → ${last})`,
        primary: makePick('line-multi.html', [
          `${k} lines across ${pNames.length} periods is a comfortable set of lines. Each row becomes one series in the template.`,
        ]),
        also: [
          { template: 'line-small-multiples.html', note: 'if the rows are not on the same scale, or you have more than six' },
          { template: 'area-stacked.html', note: 'if the rows are shares of one total' },
        ],
        avoid: [{ what: 'one bar per cell', note: `${k} × ${pNames.length} bars is a wall.` }],
        rules: [...lineRules, `Template note: years live in the column names — put ${pNames.join(', ')} in years and one values array per row.`],
      };
    }
    return {
      relationship: `Wide format: change over time across ${k} ${cat ? 'groups' : 'rows'} (${first} → ${last})`,
      primary: makePick('line-small-multiples.html', [
        `${k} series across ${pNames.length} periods: small multiples give every one a panel on a shared scale instead of a tangle of lines.`,
      ]),
      also: [
        { template: 'slope.html', note: `if only "${first}" and "${last}" matter — two columns is a before/after, which is slope's whole job` },
        { template: 'line-multi.html', note: 'only by keeping the top three to five' },
      ],
      avoid: [{ what: 'one plot with all of them', note: 'past six lines the crossings mean nothing.' }],
      rules: [
        `Template note: put ${pNames.join(', ')} in years and one values array per row; keep the top 9–12 rows by "${last}".`,
        ...manyCats(cat ?? { uniques: [], name: 'rows' }, 12),
      ],
    };
  }

  // ── time on the x axis ──────────────────────────────────────────────────────
  if (dates.length >= 1) {
    const t = dates[0];
    const span = `${t.firstLabel} → ${t.lastLabel}`;
    const freq = ({ year: 'yearly', quarter: 'quarterly', month: 'monthly', week: 'weekly', day: 'daily' } as Record<string, string>)[t.granularity ?? 'month'] ?? 'regular';

    if (cats.length === 0) {
      if (nums.length === 1) {
        if (intent === 'rank') {
          rules.push('For a ranking over time, keep four to six moments and no more than eight items; that is bump territory.');
        }
        if (n <= 4) {
          return {
            relationship: `A few points over time (${span})`,
            primary: makePick('bar.html', [
              `Only ${n} periods. Columns read more honestly than a line that implies everything in between.`,
            ]),
            also: [{ template: 'line.html', note: 'if the gaps between the periods are even and the trend matters more than the levels' }],
            avoid: [{ what: 'pie, donut', note: 'this is one measure across time, not parts of a whole.' }],
            rules: [...barRules, ...negativeNote(num0), ...skewNote(num0)],
          };
        }
        return {
          relationship: `One measure over time (${span}, ${freq})`,
          primary: makePick('line.html', [
            `${n} points from ${t.firstLabel} to ${t.lastLabel} is a line's home turf.`,
            `A single line gets a finding for a title, the peak called out, and the last value printed at its end.`,
          ]),
          also: [
            { template: 'bar.html', note: 'if the periods are few or uneven and exact levels matter more than the shape' },
            { template: 'area-stacked.html', note: 'only when you add more series that together make up a total' },
          ],
          avoid: [{ what: 'pie, donut', note: 'a trend is not a part-to-whole.' }],
          rules: [...lineRules, ...negativeNote(num0), ...skewNote(num0)],
        };
      }
      // several numeric columns against time
      if (nums.length === 2) {
        return {
          relationship: `Two measures over time (${span})`,
          primary: makePick('line-multi.html', [
            'Two measures, two lines, labelled straight at their ends — no legend box needed.',
            'If the two columns use different units, index both to 100 at the start or draw two panels; never give them two y axes.',
          ]),
          also: [{ template: 'line-small-multiples.html', note: 'if the lines are not on the same scale and one would crush the other' }],
          avoid: [{ what: 'dual y axes', note: 'two scales on one plot let you prove any point you like.' }],
          rules: [...lineRules, ...skewNote(nums[0])],
        };
      }
      if (nums.length <= 5) {
        return {
          relationship: `Several measures over time (${span})`,
          primary: makePick('line-multi.html', [
            `${nums.length} lines is near the comfortable ceiling (five). Highlight the one the title is about and mute the rest.`,
          ]),
          also: [{ template: 'line-small-multiples.html', note: 'often the better call past three lines — every panel gets its own space' }],
          avoid: [{ what: 'a different colour for every line with a legend underneath', note: 'label lines directly instead.' }],
          rules: [...lineRules, ...skewNote(nums[0])],
        };
      }
      return {
        relationship: `${nums.length} measures over time (${span})`,
        primary: makePick('line-small-multiples.html', [
          `${nums.length} lines on one plot would be spaghetti. Small multiples put each on its own panel, sharing one scale.`,
        ]),
        also: [{ template: 'line-multi.html', note: 'only if you drop to the three or four that matter' }],
        avoid: [{ what: 'one giant multi-line chart', note: 'past five lines nobody can follow a single series.' }],
        rules: [...lineRules, ...skewNote(nums[0])],
      };
    }

    // time + category + number(s)
    const c = cats[0];
    const k = c.uniques?.length ?? 0;
    if (nums.length > 1) rules.push(`You have ${nums.length} measures: chart one at a time, or index them to 100 first.`);

    if (intent === 'share') {
      if (k <= 5) {
        return {
          relationship: `A share splitting over time (${span}, ${k} groups)`,
          primary: makePick('area-stacked.html', [
            `${k} groups filling 100% reads as bands that grow and shrink. The first band sits on the baseline, so lead with the one the story is about.`,
          ]),
          also: [
            { template: 'bar-100.html', note: 'if you have fewer than eight periods and want each share to be exact' },
            { template: 'line-small-multiples.html', note: 'if the story is one group breaking away from the pack' },
          ],
          avoid: [{ what: 'stacked lines or overlapping areas', note: 'you cannot read the middle bands.' }],
          rules: [...rules, ...manyCats(c, 5), 'Rows should add up to 100. Print last-year values inside each band.'],
        };
      }
      return {
        relationship: `A share splitting over time (${span}, ${k} groups)`,
        primary: makePick('bar-100.html', [
          `${k} groups is too many for bands. Keep the top five and roll the rest into "Other"; 100% columns stay readable that way.`,
        ]),
        also: [{ template: 'line-small-multiples.html', note: 'if the top groups are what matters and you can drop the rest' }],
        avoid: [{ what: 'stacked area with 12 bands', note: 'the small bands become unreadable slivers.' }],
        rules: [...rules, ...manyCats(c, 12)],
      };
    }

    if (intent === 'rank' && k <= 8 && n <= 6) {
      return {
        relationship: `Ranks across ${n} moments (${k} groups)`,
        primary: makePick('bump.html', [
          `${k} lines across ${n} moments is exactly what a bump chart is for. One highlighted line, the rest quiet.`,
        ]),
        also: [{ template: 'slope.html', note: 'if you only have two moments' }, { template: 'line-multi.html', note: 'if the actual values matter more than the order' }],
        avoid: [{ what: 'bump with more than 8 lines', note: 'the crossings stop meaning anything.' }],
        rules: [...rules, 'Every moment must use each rank exactly once.'],
      };
    }

    if (k <= 2) {
      return {
        relationship: `Change over time across ${k} groups (${span})`,
        primary: makePick('line-multi.html', [
          `${k} lines is easy to follow; label them at the right edge and skip the legend.`,
        ]),
        also: [
          { template: 'slope.html', note: 'if you only have two moments' },
          { template: 'line-small-multiples.html', note: 'if you add more groups later' },
        ],
        avoid: [{ what: 'stacked bars of the two', note: 'only interesting if they are parts of one total.' }],
        rules: [...lineRules, ...negativeNote(num0), ...skewNote(num0)],
      };
    }
    if (k <= 6) {
      return {
        relationship: `Change over time across ${k} groups (${span})`,
        primary: makePick('line-multi.html', [
          `${k} groups is the comfortable range for lines. Highlight one, mute the rest, label at the right ends.`,
        ]),
        also: [
          { template: 'line-small-multiples.html', note: 'often cleaner past four groups; every group gets its own panel' },
          { template: 'bar-ranked.html', note: 'for the latest period only, as a snapshot' },
        ],
        avoid: [
          { what: 'pie, donut', note: 'this is a trend, not a share.' },
          { what: 'a colour per group plus a legend', note: 'direct labels read faster.' },
        ],
        rules: [...lineRules, ...negativeNote(num0), ...skewNote(num0)],
      };
    }
    if (k <= 16) {
      return {
        relationship: `Change over time across ${k} groups (${span})`,
        primary: makePick('line-small-multiples.html', [
          `${k} lines would tangle. Small multiples give each group a panel on one shared scale — the honest fix for too many lines.`,
        ]),
        also: [
          { template: 'line-multi.html', note: 'only by keeping the top three to five groups and rolling the rest into "Other"' },
          { template: 'slope.html', note: 'if only the first and last moments matter' },
        ],
        avoid: [{ what: 'spaghetti', note: 'twelve lines on one plot is a wall, not a chart.' }],
        rules: [...rules, ...manyCats(c, 12)],
      };
    }
    return {
      relationship: `Change over time across ${k} groups (${span})`,
      primary: makePick('line-small-multiples.html', [
        `${k} groups is far too many lines. Pick the top 9–12 by their latest value (or by peak) for the panels.`,
      ]),
      also: [{ template: 'bar-ranked.html', note: 'for the latest period alone, top 12 plus "Other"' }],
      avoid: [{ what: 'a line per group', note: 'nobody can read this many.' }],
      rules: [...rules, ...manyCats(c, 12)],
    };
  }

  // ── no time column ──────────────────────────────────────────────────────────
  const hasNeg = nums.some((c) => (c.negatives ?? 0) > 0);

  // one number, no category: distribution
  if (cats.length === 0) {
    if (nums.length === 1) {
      return {
        relationship: `One number across ${n} rows`,
        primary: makePick('histogram.html', [
          `${n} values of "${num0.name}" and nothing to group them by: bin them and look at the shape.`,
        ]),
        also: [{ template: 'box-plot.html', note: 'if you only need the median and spread in one line' }],
        avoid: [{ what: 'bar chart of every row', note: 'that is a wall of bars, not a distribution.' }],
        rules: ['Use equal bin widths and say what one bin is.', ...skewNote(num0), ...negativeNote(num0)],
      };
    }
    if (nums.length === 2) {
      const pairs = rowsOfTwo(nums[0], nums[1]);
      const r = pearson(pairs.xs, pairs.ys);
      const strength = Math.abs(r) >= 0.7 ? 'strong' : Math.abs(r) >= 0.4 ? 'moderate' : 'weak';
      return {
        relationship: `Two numbers per row: "${nums[0].name}" and "${nums[1].name}"`,
        primary: makePick('scatter.html', [
          `Two measures on ${n} rows, no grouping. A scatter shows whether they move together.`,
          `Measured here: Pearson r = ${r.toFixed(2)} (${strength} ${r >= 0 ? 'positive' : 'negative'}). Do not call it a cause.`,
        ]),
        also: [{ template: 'bubble.html', note: 'if you add a third number that deserves circle area (population, budget, count)' }],
        avoid: [{ what: 'two separate bar charts', note: 'they hide the relationship you are asking about.' }],
        rules: [
          'Label only the handful of points that carry the story; give each one a nudge with dx / dy.',
          ...labelHint,
          ...negativeNote(nums[0]),
          ...skewNote(nums[0]),
        ],
      };
    }
    return {
      relationship: `Three or more numbers per row (${nums.length} columns)`,
      primary: makePick('bubble.html', [
        `Use "${nums[0].name}" on x, "${nums[1].name}" on y and "${nums[2].name}" as circle area.`,
        'Area, not radius, must track the third number — the template already does this.',
      ]),
      also: [{ template: 'scatter.html', note: 'if the third number does not earn its ink' }],
      avoid: [{ what: 'a scatter where the third number changes dot radius linearly', note: 'a doubled radius looks four times bigger.' }],
      rules: ['Keep the size key visible; readers cannot decode bubble area without one.'],
    };
  }

  // category + one number
  if (cats.length === 1 && nums.length === 1) {
    const c = cats[0];
    const k = c.uniques?.length ?? 0;
    const avgLen = c.avgLen ?? 0;
    const labels = c.uniques?.slice(0, 8).join(', ') ?? '';

    if (intent === 'funnel') {
      return {
        relationship: `Ordered stages (${k} steps in "${c.name}")`,
        primary: makePick('funnel.html', [
          'Stages in order with a count at each step. Keep it in funnel order, biggest first.',
        ]),
        also: [{ template: 'bar-ranked.html', note: 'if the steps are not really sequential' }],
        avoid: [{ what: 'funnel shapes drawn to a fake width', note: 'the template draws bars to scale — keep it that way.' }],
        rules: ['Sort the rows from the first stage to the last before charting.', 'Print the share of the top stage beside each count.'],
      };
    }
    if (intent === 'share') {
      if (k <= 4) {
        return {
          relationship: `A whole split into ${k} parts`,
          primary: makePick('donut.html', [
            `${k} slices is within a donut's licence (four is the limit). Put the total in the middle and the shares in a key.`,
          ]),
          also: [
            { template: 'waffle.html', note: 'for one headline share you want people to remember' },
            { template: 'bar-ranked.html', note: 'if the parts are close in size — bars compare better' },
          ],
          avoid: [{ what: 'donut with five or more slices', note: 'that is a bar chart in a costume.' }],
          rules: [...rules, 'Slices should add up to 100. Order them biggest first, clockwise from 12 o\'clock.'],
        };
      }
      if (k <= 6) {
        return {
          relationship: `A whole split into ${k} parts`,
          primary: makePick('waffle.html', [
            `${k} parts is more than a donut can carry. A 100-square waffle (or a single 100% bar) keeps the share honest.`,
          ]),
          also: [
            { template: 'bar-100.html', note: 'one column, 100% tall, for the same share' },
            { template: 'bar-ranked.html', note: 'if comparing the parts matters more than the whole' },
          ],
          avoid: [{ what: 'pie with ' + k + ' slices', note: 'slices past four are impossible to compare by eye.' }],
          rules: [...rules, 'Add the values up; if they are not out of 100, convert them first or use bar-ranked.'],
        };
      }
      return {
        relationship: `A ranking of ${k} parts`,
        primary: makePick('bar-ranked.html', [
          `${k} parts is a ranking, not a donut. Horizontal bars, sorted biggest first, values at the bar ends.`,
        ]),
        also: [{ template: 'lollipop.html', note: 'for a lighter look when there are 10+ rows' }],
        avoid: [{ what: 'pie, treemap', note: 'pie is unreadable past four slices; treemap is for nested or unordered pieces.' }],
        rules: [...barRules, ...negativeNote(num0)],
      };
    }
    if (intent === 'deviation' || (hasNeg && intent !== 'rank')) {
      return {
        relationship: `Values around zero across ${k} groups`,
        primary: makePick('bar-diverging.html', [
          'Values go below zero (or are signed changes), so bars grow both ways from a zero line, sorted from most positive to most negative.',
        ]),
        also: [{ template: 'dumbbell.html', note: 'if each row is a before/after pair instead of one signed value' }],
        avoid: [{ what: 'stacked bars or a line', note: 'neither shows direction around zero this cleanly.' }],
        rules: [...barRules, 'Sort from the most positive value to the most negative.'],
      };
    }
    if (k <= 8 && avgLen <= 12) {
      const notes = [...barRules, ...negativeNote(num0)];
      if (hasNeg) notes.push('For net change above and below zero, bar-diverging.html reads better.');
      return {
        relationship: `A comparison across ${k} groups`,
        primary: makePick('bar.html', [
          `${k} groups with short names: vertical columns, sorted biggest first, one bar in the accent colour.`,
        ]),
        also: [
          { template: 'bar-ranked.html', note: 'if names grow longer or the list grows past eight' },
          { template: 'lollipop.html', note: 'for a lighter treatment' },
          { template: 'donut.html', note: `only if these ${k} parts truly are a whole — four slices max` },
        ],
        avoid: [{ what: '3D, gradients, shadows', note: 'all of them make lengths harder to compare.' }],
        rules: notes,
      };
    }
    if (k <= 20) {
      return {
        relationship: `A ranking of ${k} groups`,
        primary: makePick(k > 12 ? 'bar-ranked.html' : 'bar-ranked.html', [
          `${k} rows or long names: turn the bars horizontal and sort them. The eye reads long labels better that way.`,
          ...(k > 12 ? ['Past 12 rows, keep the top 12 and fold the tail into "Other", or switch to lollipop.html.'] : []),
        ]),
        also: [
          { template: 'lollipop.html', note: k > 10 ? 'a lighter alternative for 10 to 25 rows' : 'a lighter alternative' },
          { template: 'bar.html', note: 'only by cutting down to eight groups with short names' },
        ],
        avoid: [{ what: 'pie', note: `${k} slices is a colour wheel, not a chart.` }, { what: 'vertical bars with tilted labels', note: 'flip the chart instead.' }],
        rules: [...barRules, ...negativeNote(num0)],
      };
    }
    return {
      relationship: `A long list of ${k} groups`,
      primary: makePick('bar-ranked.html', [
        `${k} rows is too many to show at once. Rank them, show the top 12, and roll the rest into "Other" (or use lollipop.html with the top 15).`,
      ]),
      also: [{ template: 'lollipop.html', note: 'the light-touch option for 15–25 rows' }],
      avoid: [{ what: 'every row at once', note: 'the labels alone would need a poster.' }],
      rules: [...barRules, `You have ${k} rows: say in the subtitle how many were left out.`, ...negativeNote(num0)],
    };
  }

  // two categories + one number: a matrix
  if (cats.length >= 2 && nums.length === 1) {
    const a = cats[0];
    const b = cats[1];
    const ka = a.uniques?.length ?? 0;
    const kb = b.uniques?.length ?? 0;
    if (ka >= 3 && kb >= 3 && ka <= 24 && kb <= 24) {
      return {
        relationship: `A grid: ${ka} × ${kb} with one number in each cell`,
        primary: makePick('heatmap.html', [
          `Two categorical dimensions ("${a.name}" × "${b.name}") with one measure in the cells: a heatmap shows the pattern in one glance.`,
        ]),
        also: [
          { template: 'line-small-multiples.html', note: `if "${b.name}" is really time (years, quarters) — treat it as a date column` },
          { template: 'bar-stacked.html', note: 'if one dimension has only two or three values and totals matter' },
        ],
        avoid: [{ what: 'a bar for every cell', note: `${ka * kb} bars would be a forest.` }],
        rules: ['Say what darker means and whether the scale is linear.', `Using one sequential ramp is fine; do not rainbow it.`],
      };
    }
    return {
      relationship: `A grid that is too wide (${ka} × ${kb})`,
      primary: makePick('bar-ranked.html', [
        `Showing both dimensions would need ${ka * kb} cells. Keep the top row of "${b.name}" (or roll up) and rank "${a.name}" instead.`,
      ]),
      also: [{ template: 'heatmap.html', note: 'after grouping the tail into "Other" so the grid stays under 15 × 15' }],
      avoid: [{ what: 'the full crosstab as bars', note: 'it will be unreadable.' }],
      rules: [...barRules],
    };
  }

  // category + two numbers
  if (cats.length === 1 && nums.length === 2) {
    const c = cats[0];
    const k = c.uniques?.length ?? 0;
    const yearPair = [nums[0].name, nums[1].name].every((s) => /^(19|20)\d{2}$/.test(s.trim()) || /(before|after|old|new|previous|current|last|this)/i.test(s));
    if (yearPair && k <= 9) {
      return {
        relationship: `Two moments across ${k} groups ("${nums[0].name}" → "${nums[1].name}")`,
        primary: makePick('slope.html', [
          `"${nums[0].name}" and "${nums[1].name}" are a before and an after. Slope lines show who moved and how far; labels sit at both ends.`,
        ]),
        also: [
          { template: 'dumbbell.html', note: 'horizontal version — better past nine groups or with long names' },
          { template: 'bar.html', note: 'only for the change on its own' },
        ],
        avoid: [{ what: 'two pies side by side', note: 'nobody can subtract slices by eye.' }],
        rules: ['Sort by the later value or by the size of change — pick the story.', 'Values on each side get nudged apart automatically; keep dx/dy edits minimal.'],
      };
    }
    return {
      relationship: `Two measures across ${k} groups ("${nums[0].name}", "${nums[1].name}")`,
      primary: makePick('dumbbell.html', [
        `Two dots per row joined by a line: whatever the gap is, the eye reads it instantly.`,
        'Both numbers must share a unit. If they do not, index them to 100 first, or draw two bar-ranked charts.',
      ]),
      also: [
        { template: 'slope.html', note: 'if the two columns are really two moments (years, before/after)' },
        { template: 'bar.html', note: 'for one column at a time' },
      ],
      avoid: [{ what: 'dual y axes', note: 'different units on two scales is a way to lie by accident.' }, { what: 'grouped bars for ten groups', note: 'busy; a dumbbell reads faster.' }],
      rules: [...rules, 'Use one scale for both dots.'],
    };
  }

  // category + three or more numbers
  if (cats.length >= 1 && nums.length >= 3) {
    const c = cats[0];
    return {
      relationship: `Three measures across ${c.uniques?.length ?? 0} groups`,
      primary: makePick('bubble.html', [
        `"${nums[0].name}" on x, "${nums[1].name}" on y, "${nums[2].name}" as circle area — three numbers in one view.`,
      ]),
      also: [
        { template: 'bar-stacked.html', note: 'if the numbers are parts of one total per row' },
        { template: 'bar-100.html', note: 'if those parts should show as shares of 100%' },
        { template: 'slope.html', note: 'if the numbers are really time periods' },
      ],
      avoid: [{ what: 'grouped bars with three series per group', note: 'busy and hard to compare.' }],
      rules: ['Give the bubble chart a size key; label only the bubbles that matter.'],
    };
  }

  // two or more numbers, no category: bubble / scatter handled above, but be safe
  return {
    relationship: `${nums.length} numbers per row`,
    primary: makePick('bubble.html', ['Three numbers go on x, y and area.']),
    also: [{ template: 'scatter.html', note: 'two numbers only' }],
    avoid: [],
    rules: [],
  };
}

// Keep only rows where both numeric columns have a value; used for Pearson r.
function rowsOfTwo(a: Column, b: Column): { xs: number[]; ys: number[] } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < (a.nums?.length ?? 0); i++) {
    const x = a.nums?.[i];
    const y = b.nums?.[i];
    if (x != null && y != null) {
      xs.push(x);
      ys.push(y);
    }
  }
  return { xs, ys };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Printing
// ─────────────────────────────────────────────────────────────────────────────
function wrap(text: string, width: number, indent: string): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && (line + ' ' + word).length > width) {
      out.push(indent + line);
      line = word;
    } else line = line ? line + ' ' + word : word;
  }
  if (line) out.push(indent + line);
  return out;
}

function describeColumn(c: Column, n: number): string {
  if (c.kind === 'number') {
    const count = c.missing > 0 ? `${c.nonMissing} of ${n} values` : `${c.nonMissing} values`;
    const parts = [count, `${compact(c.min ?? 0)} to ${compact(c.max ?? 0)}`, `median ${compact(c.median ?? 0)}`];
    return `${parts.join(' · ')}${c.percent ? ' · %' : ''}`;
  }
  if (c.kind === 'date') return `${c.nonMissing} values · ${c.firstLabel} → ${c.lastLabel} (${c.granularity})`;
  if (c.kind === 'category') {
    const names = (c.uniques ?? []).slice(0, 4).join(', ');
    const more = (c.uniques?.length ?? 0) > 4 ? ', …' : '';
    const perRow = (c.uniques?.length ?? 0) === n && n > 20 ? ' (one per row — labels, not groups)' : '';
    return `${c.uniques?.length} groups · ${names}${more}${perRow}`;
  }
  if (c.kind === 'id') return `unique per row — ignored`;
  return 'empty';
}

function renderText(table: { label: string }, cols: Column[], n: number, adv: Advice): string {
  const lines: string[] = [];
  const nameW = Math.min(18, Math.max(8, ...cols.map((c) => c.name.length)));
  lines.push(`chartpick · ${table.label}`);
  lines.push(`${n} rows · ${cols.length} columns`);
  lines.push('');
  lines.push('Columns');
  for (const c of cols) {
    const tag = c.kind === 'category' ? 'category' : c.kind;
    lines.push(`  ${c.name.padEnd(nameW)}  ${tag.padEnd(8)}  ${describeColumn(c, n)}`);
  }
  lines.push('');
  lines.push('What you have');
  lines.push(...wrap(adv.relationship, 84, '  '));
  lines.push('');
  lines.push(`Make this   templates/${adv.primary.template}`);
  lines.push(`  ${adv.primary.name}`);
  for (const reason of adv.primary.why) {
    const [first, ...rest] = wrap(reason, 80, '');
    lines.push('  - ' + first);
    for (const r of rest) lines.push('    ' + r);
  }
  if (adv.also.length) {
    lines.push('');
    lines.push('Also works');
    for (const a of adv.also) {
      const [first, ...rest] = wrap(`templates/${a.template} — ${a.note}`, 82, '');
      lines.push('  ' + first);
      for (const r of rest) lines.push('  ' + r);
    }
  }
  if (adv.avoid.length) {
    lines.push('');
    lines.push('Leave out');
    for (const a of adv.avoid) {
      const [first, ...rest] = wrap(`${a.what} — ${a.note}`, 82, '');
      lines.push('  ' + first);
      for (const r of rest) lines.push('  ' + r);
    }
  }
  if (adv.rules.length) {
    lines.push('');
    lines.push('Keep in mind');
    for (const r of adv.rules) {
      const [first, ...rest] = wrap(r, 82, '');
      lines.push('  - ' + first);
      for (const x of rest) lines.push('    ' + x);
    }
  }
  lines.push('');
  lines.push('Next: copy that template from the skill folder, replace SPEC with your data,');
  lines.push('write the title as the finding, then run the checklist in references/chart-sins.md.');
  return lines.join('\n') + '\n';
}

// ─────────────────────────────────────────────────────────────────────────────
//  CLI
// ─────────────────────────────────────────────────────────────────────────────
function main(argv: string[]): number {
  let file: string | null = null;
  let json = false;
  let intent: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      console.log(HELP);
      return 0;
    }
    if (a === '--list') {
      const pad = Math.max(...Object.keys(TEMPLATES).map((k) => k.length));
      for (const [k, v] of Object.entries(TEMPLATES)) console.log(`${k.padEnd(pad)}  ${v}`);
      return 0;
    }
    if (a === '--json') {
      json = true;
      continue;
    }
    if (a === '--intent' || a.startsWith('--intent=')) {
      intent = a.includes('=') ? a.slice('--intent='.length) : argv[++i];
      if (!intent || !INTENTS.includes(intent)) {
        console.error(`chartpick: --intent must be one of: ${INTENTS.join(', ')}`);
        return 2;
      }
      continue;
    }
    if (a.startsWith('-') && a !== '-') {
      console.error(`chartpick: unknown option ${a}. Try --help.`);
      return 2;
    }
    if (file === null) file = a;
    else {
      console.error('chartpick: one data file at a time, please.');
      return 2;
    }
  }
  if (file === null) {
    console.error('chartpick: missing data file. Try: chartpick data.csv  (or --help)');
    return 2;
  }

  try {
    const table = loadTable(file);
    const cols = inferColumns(table.header, table.rows);
    const adv = recommend(cols, table.rows.length, intent);
    if (json) {
      const payload = {
        file: table.label,
        rows: table.rows.length,
        intent,
        columns: cols.map((c) => ({
          name: c.name,
          kind: c.kind,
          missing: c.missing,
          ...(c.kind === 'number' ? { min: c.min, max: c.max, mean: c.mean, median: c.median, negatives: c.negatives, zeros: c.zeros, percent: !!c.percent } : {}),
          ...(c.kind === 'date' ? { first: c.firstLabel, last: c.lastLabel, granularity: c.granularity } : {}),
          ...(c.kind === 'category' ? { groups: c.uniques?.length, sample: c.uniques?.slice(0, 8) } : {}),
        })),
        relationship: adv.relationship,
        primary: { template: `templates/${adv.primary.template}`, name: adv.primary.name, why: adv.primary.why },
        also: adv.also.map((a) => ({ template: `templates/${a.template}`, note: a.note })),
        avoid: adv.avoid,
        rules: adv.rules,
      };
      console.log(JSON.stringify(payload, null, 2));
    } else {
      console.log(renderText(table, cols, table.rows.length, adv));
    }
    return 0;
  } catch (err) {
    console.error(`chartpick: ${(err as Error).message}`);
    return 1;
  }
}

// Run only when called as a program, so tests can import the pieces.
const invokedDirectly = process.argv[1] !== undefined && resolvePath(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) process.exitCode = main(process.argv.slice(2));

export { main, TEMPLATES, parseDelimited, inferColumns, parsePeriod, parseNumber };
