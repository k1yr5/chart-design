---
name: chart-design
description: Draw editorial-quality data charts as one self-contained HTML file with inline SVG — no libraries, no build step, no network. Use when the user asks for a chart, graph, plot, dashboard, report figure or infographic, when data should become a visual, or when an existing chart looks cluttered, generic or misleading and needs a redesign. 25 chart types, a deterministic chart chooser (scripts/chartpick.ts), themes for paper and graphite, and a house style that catches chart sins before they ship.
license: MIT
metadata:
  version: "1.0.0"
---

# Chart Design

Data charts that look like a person who reads Tufte and the Financial Times made them: one finding on top, direct labels, zero decoration that isn't doing a job.

Every chart is a single `.html` file with inline CSS and SVG. Double-click it and it works, offline, in any browser. No chart library, no fonts to download, no build.

## What lives where

All paths are relative to this skill folder.

| Path | What it is |
|---|---|
| `templates/` | 25 working charts. Each is a finished page with a `SPEC` block you edit. |
| `scripts/chartpick.ts` | Reads a CSV, TSV or JSON file and recommends a template with reasons and rules. Zero dependencies; Node 23+ or Bun. |
| `references/visual-vocabulary.md` | Which chart form for which data relationship, with limits and upgrade paths. |
| `references/chart-sins.md` | The audit checklist. Read it before calling a chart finished. |
| `references/craft.md` | House style: type, colour, axes, labels, numbers, sizes, accessibility. |
| `references/frameworks.md` | When the chart must live inside an app (Recharts, Chart.js, ECharts, Plotly, D3, matplotlib). |

## Workflow

**1. Look at the data first.** If the numbers are in a file, run the chooser before deciding anything:

```bash
node scripts/chartpick.ts data.csv            # prose + rules
node scripts/chartpick.ts data.csv --json     # same, for parsing
node scripts/chartpick.ts data.csv --intent share   # when the goal is ambiguous
```

(Use `bun` instead of `node` if that is what the machine has. If the data only exists in the conversation, write it to a temp CSV/JSON first, or map it to the table below by hand.) Read the **Keep in mind** lines; they are the traps for this particular dataset.

**2. Pick the form.** Start with the chooser's `Make this`. If the user's goal differs, pass `--intent` or open `references/visual-vocabulary.md`. Never force data into a form past its limits:

| Data problem | Do this instead |
|---|---|
| More than 8 categories on one bar chart | Top 8 + "Other", or `bar-ranked.html` / `lollipop.html` |
| More than 5 lines | `line-small-multiples.html` (top 9–12, shared scale) |
| Pie or donut with 5+ slices | `bar-ranked.html`, `waffle.html` or `bar-100.html` |
| Two measures with different units | Index both to 100, or two panels. Never a second y axis |
| 30+ rows of two numbers | `scatter.html`; label only the points that matter |
| The number column is really a year ("2021", "2022" as column names) | Wide time format → `line-multi.html`, `slope.html` or `line-small-multiples.html` |

**3. Write the words before the code.** The text is half the chart:
- **Kicker**: topic · context, two or three words, uppercase in the CSS ("Coffee · Illustrative").
- **Title**: the finding, as a sentence. "Meetings end on the half hour", not "Meeting length distribution". If the title is a question mark or a variable name, rewrite it.
- **Dek**: one or two sentences: what is measured, unit, period, and a second takeaway. Say "Sample figures for layout" when the data is illustrative.
- **Source / note**: where the numbers came from. If you did not replace the demo numbers, leave "Illustrative data" in place — never let demo numbers pass as facts.

**4. Build from the template.** Copy the chosen file from `templates/` to wherever the user wants the output (e.g. `charts/<slug>.html`), then edit only:

- `SPEC` — the data, title, kicker, dek, source, note, `theme`, and the chart-specific fields listed in the template's row below.
- `THEMES` — only when matching a brand (see Brand, below).

Leave the drawing code alone unless the user asks for a structural change. Each template has a comment block above `SPEC` explaining its fields, and every number is driven from `SPEC`; if you find yourself hard-coding coordinates, stop and re-read the template.

**5. Look at the chart.** If a headless browser or Playwright is available, render a screenshot and actually look at it: text collisions, labels cut off at edges, overflow, a label sitting on a line, an empty void where the story should be. Fix and re-render. No browser? Trace the coordinates for the few labels that can collide and run `references/chart-sins.md` by eye.

**6. Report.** Give the file path(s), the template used, and anything the user must fill in (real numbers, source line, brand). Say plainly if the chart still uses sample data.

## House rules (do not break these)

1. **Bars start at zero.** Every time. Lines don't have to.
2. **No dual y-axes.** Ever. Same for two y scales wearing one chart.
3. **Pie and donut: four slices maximum.** Past that it is a bar chart in costume.
4. **No rainbow.** Six to eight categorical colours at most, then "Other". One accent colour for the thing the title talks about; everything else wears a calm palette colour or steps back.
5. **Label directly.** Names at the ends of lines, values at the ends of bars. A legend is a fallback, not the default.
6. **Sort bars** biggest first (unless the categories are ordinal or time). Time runs left to right.
7. **No 3D, gradients, drop shadows, or a library's default colours.** The house palette or the user's brand, nothing else.
8. **Bubble area tracks the number** (`r ∝ √value`), never radius.
9. **Every chart has** kicker, finding-as-title, dek with unit and period, and a source line. Sample data says so.
10. **No external requests.** No CDN fonts, no scripts, no images. The file must open offline with a clean console.

The small `chart-design` credit in the footer is on by default and can be switched off with `credit: false` in `SPEC` if the user asks. Don't remove it silently.

## Templates

25 files in `templates/`. The `SPEC` fields column names only the chart-specific ones; every template also takes `theme`, `kicker`, `title`, `dek`, `source`, `note`, `credit`.

| Template | Use it when | Chart-specific `SPEC` |
|---|---|---|
| `line.html` | One measure over time, 5+ periods | `start`, `values[]`, `unit`, optional `refLine`, `peakNote` |
| `line-multi.html` | 2–5 series over time, direct end labels | `years[]`, `series[{name, values[], highlight?, mute?, color?}]`, optional `crossing`, `crossingNote` |
| `line-small-multiples.html` | 6–15 series over time on one shared scale | `years[]`, `panels[{label, values[], highlight?}]` |
| `area-stacked.html` | Shares of a total over time, 3–5 bands, rows sum to 100 | `years[]`, `series[{name, color, values[], startNote?}]` |
| `slope.html` | Two moments, 5–9 items, one clear mover | `fromLabel`, `toLabel`, `data[{label, from, to}]`, `highlight` |
| `bar.html` | Up to 8 categories, short names, one highlight | `data[{label, value}]`, `highlight`, `unit`, `digits` |
| `bar-ranked.html` | Ranked list, long names or 9–13 items | `data[{label, value}]`, `highlight`, `digits` |
| `lollipop.html` | Long ranking (10–25 rows), lighter feel | `data[{label, value}]`, `highlight`, `unit`, `digits` |
| `bar-stacked.html` | Absolute totals over a few periods, split into parts | `periods[]`, `series[{name, color, values[], highlight?}]`, `totalPrefix`, `totalSuffix` |
| `bar-100.html` | A share over time, 3–4 parts, rows sum to 100 | `periods[]`, `series[{name, color, values[], highlight?}]`, `halfLine` |
| `waffle.html` | One big share or a 2–3 part whole, 100 squares | `segments[{label, value, color}]`, `statNote` |
| `donut.html` | Exactly 3–4 slices with a real total | `total`, `centerValue`, `centerLabel`, `data[{label, value, color}]` |
| `treemap.html` | Many unordered pieces of one whole | `data[{label, value, color?}]` |
| `waterfall.html` | Start value, signed deltas, end value | `steps[{label, value, type?}]`, `currency` |
| `funnel.html` | Ordered stages with drop-off | `stages[{label, value}]` |
| `histogram.html` | Distribution of one number | `bins[{start, share}]`, `binWidth`, `highlight[]`, `xTicks[]` |
| `box-plot.html` | Spread of a number across 4–6 groups | `data[{label, lo, q1, med, q3, hi, highlight?}]`, `xTicks[]` |
| `scatter.html` | Relationship between two numbers | `points[{x, y, label?, dx?, dy?, anchor?}]`, `trend`, `xTicks[]`, `yTicks[]`, `annotation` |
| `connected-scatter.html` | One thing's path through two measures over time | `years[]`, `series[{name, color, points[[x,y]], dx, dy}]`, `refX`, `refY` |
| `bubble.html` | Scatter + a third number as circle area | `data[{name, x, y, size, inside?, dx?, dy?, highlight?}]`, `sizeLegend[]` |
| `heatmap.html` | One number in a rows × columns grid | `rows[]`, `cols[]`, `values[][]` (0–100), `peak`, `peakNote` |
| `calendar.html` | One year of daily numbers, one square a day | `year`, `steps[]`, `goal`, `levels[]` |
| `bar-diverging.html` | Values above and below zero | `data[{label, value}]` (signed, sorted + to −) |
| `dumbbell.html` | Two points per row joined (before/after, us/them) | `oldLabel`, `newLabel`, `data[{label, old, new}]`, `highlight` |
| `bump.html` | Rank changes across 3–6 moments, ≤7 items | `years[]`, `series[{name, ranks[], highlight?}]` |

If the real data has more rows than the demo: apply the form's limit (top N, "Other", small multiples) instead of squeezing every row in. A chart that shows forty bars is a spreadsheet with extra steps.

## Editing a template

- Everything editable sits in `const SPEC = { ... }` near the top of the `<script>`. Comments above it describe the fields.
- `theme: 'paper'` is the default; `'graphite'` is the dark skin. Add `?theme=graphite` to the URL to preview without editing.
- `credit: false` removes the corner credit.
- Colours accept `'accent'`, a palette index `0`–`6`, or a hex string (see each template's `colorOf`).
- Keep formatting honest: round to the precision that exists (`digits`), use the unit in `dek` and on labels, don't print 61.3% when the source says 61%.
- After editing, open the file. Console clean, no `NaN` attributes (a broken scale shows up exactly this way).

## Brand and themes

Default to `paper` and say once that it can be restyled. If the user supplies brand colours, a website URL, or a design system, adapt the `THEMES` block of every template you deliver:

- Map: `bg` (page), `ink` (primary text), `muted` (secondary text, axis numbers), `faint` (footer, de-emphasised series), `grid`, `axis`, `accent` (the one thing the title talks about), `palette` (6–7 categorical colours), `up`, `down` (for diverging bars).
- Keep contrast: `ink` on `bg` ≥ 7:1, `muted` on `bg` ≥ 4.5:1, `accent` on `bg` ≥ 4.5:1 when accent text is used. `faint` is for small print only.
- Fonts stay system stacks. Do not add Google Fonts or any `<link>`. If the brand font matters, embed it as base64 only when the user provides the file.
- Don't change layout geometry to match a brand. Tokens in, everything else unchanged.

## When this is not a standalone page

- **Charts inside an app** (React, Next.js, Vue, Svelte, or the user names Recharts, Chart.js, ECharts, Plotly, D3, matplotlib): read `references/frameworks.md` and apply the same tokens, rules and fixes in that library. Don't hand them an `.html` file when they asked for a component.
- **Diagrams, flowcharts, org charts, architecture pictures**: not this skill. This one is for numbers on axes.
- **A chart that already exists and is ugly or misleading**: diagnose it against `references/chart-sins.md`, say what is wrong in one or two lines, then rebuild it in the closest template.

## Definition of done

- [ ] `chartpick` run on the data (or the data shape matches the template table) and its "Keep in mind" notes handled.
- [ ] The title states the finding; kicker, dek (unit + period) and source are filled in. Sample data is labelled as such.
- [ ] House rules pass. `references/chart-sins.md` would come back clean.
- [ ] Rendered or coordinate-checked: no collisions, no clipped text, no `NaN`, nothing overflowing the frame.
- [ ] Opens offline with a clean console; no external requests.
- [ ] Credit kept, or switched off on request.
