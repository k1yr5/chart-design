# chart-design

![Before and after: a default agent chart on the left, the same twelve numbers drawn with chart-design on the right](docs/hero.png)

**Editorial data charts for coding agents.** One self-contained HTML file per chart — inline SVG, no libraries, no network — with a finding for a title, labels where your eyes already are, and bars that start at zero.

25 templates · a chart chooser that reads your CSV · two themes · zero dependencies · MIT

---

Your agent can write a chart in its sleep. Left alone it ships the same one almost every time: twelve gradient columns in twelve colours, an axis that starts at 40 so the difference looks dramatic, tilted labels, a legend that says "Series 1", four decimal places nobody asked for. You have seen it. I have shipped it.

The numbers are usually fine. The chart is the problem.

`chart-design` is a skill for Claude Code, Codex, Cursor, OpenCode and friends that fixes the second part. It reads the data first, picks a form that fits, and draws it like a person who cares: warm paper, a serif headline that states the finding, one accent colour on the thing that matters, direct labels, a source line, and not one pixel of decoration that isn't doing a job.

## Install

```bash
npx skills add k1yr5/chart-design
```

In Claude Code, as a plugin:

```text
/plugin marketplace add k1yr5/chart-design
/plugin install chart-design@chart-design
```

Or keep it completely manual: clone this repo and point your agent at `skills/chart-design/SKILL.md` (or copy `skills/chart-design/` into `~/.claude/skills/`).

## Then just ask

- *"Chart our signups by month for 2025. Here's the CSV."*
- *"Make my dashboard's revenue chart not look like every dashboard."*
- *"I have 14 regions in `sales.csv`. Show me which ones matter."*
- *"This chart says 'Chart 1 — Revenue by Region'. It's ugly and the axis starts at 40. Fix it."*
- *"Compare our 2020 and 2025 numbers for these eight markets."*

The agent reads the data, runs the chooser, tells you which form it picked and why, then writes a single `.html` file. Open it. That's the whole install.

## What it makes

<table>
<tr>
<td width="33%"><img src="docs/screenshots/line-multi.png" alt="Multi-line chart: Streaming now takes more than half of TV time"></td>
<td width="33%"><img src="docs/screenshots/scatter.png" alt="Scatter plot: Money buys happiness, but the returns fade fast"></td>
<td width="33%"><img src="docs/screenshots/donut.png" alt="Donut chart: The restaurant gets just half of your delivery order"></td>
</tr>
<tr>
<td><img src="docs/screenshots/slope.png" alt="Slope chart: Denmark went from 16% to 65% electric in five years"></td>
<td><img src="docs/screenshots/waterfall.png" alt="Waterfall chart: Discounts and refunds ate more than half of the price rise"></td>
<td><img src="docs/screenshots/bar-100.png" alt="100% stacked bars: Hybrids and electric cars now outsell petrol and diesel"></td>
</tr>
</table>

All 25, grouped by the job they do:

- **Change over time** — `line` · `line-multi` · `line-small-multiples` · `area-stacked` · `slope` · `bump`
- **Ranking and magnitude** — `bar` · `bar-ranked` · `lollipop`
- **Part-to-whole** — `waffle` · `donut` · `bar-100` · `bar-stacked` · `treemap`
- **Deviation, before/after** — `bar-diverging` · `dumbbell` · `waterfall`
- **Distribution** — `histogram` · `box-plot`
- **Correlation** — `scatter` · `connected-scatter` · `bubble`
- **Matrix and time** — `heatmap` · `calendar`
- **Drop-off** — `funnel`

Every one of them ships with working sample data, a comment block explaining its `SPEC`, and a `<title>` tooltip on every mark. The full gallery, with a paper/graphite switch, is a single file: save the repo and open [`docs/gallery.html`](docs/gallery.html).

## It picks the chart before it draws

The skill comes with a small chooser. Point it at a CSV, TSV or JSON file and it tells the agent which template to start from, what to watch for in *this* data, and what not to do:

```text
$ node skills/chart-design/scripts/chartpick.ts examples/sales-by-region.csv

chartpick · sales-by-region.csv
96 rows · 3 columns

Columns
  month     date      96 values · 2024-01 → 2025-12 (month)
  region    category  4 groups · North, South, East, West
  revenue   number    96 values · 18.7k to 99.1k · median 39.9k

What you have
  Change over time across 4 groups (2024-01 → 2025-12)

Make this   templates/line-multi.html
  two to five series over time, labelled at their right ends
  - 4 groups is the comfortable range for lines. Highlight one, mute the rest, label
    at the right ends.

Also works
  templates/line-small-multiples.html — often cleaner past four groups; every group
  gets its own panel
  templates/bar-ranked.html — for the latest period only, as a snapshot

Leave out
  pie, donut — this is a trend, not a share.
  a colour per group plus a legend — direct labels read faster.

Keep in mind
  - A line encodes position, not length, so the y axis does not need zero — but label
    the values the reader should leave with.
```

It handles dates (`2024-01`, `2024 Q3`, `Jan 2024`, `2025-W07`, `2024-01-15T10:30:00Z`), years, currencies and percentages, quoted CSV fields, wide tables (`country, 2021, 2022, …`), missing cells, JSON arrays and `{columns, rows}` objects. `--intent share`, `rank`, `deviation`, `funnel` and friends nudge it when the data alone can't tell what you want to say. `--json` gives the same advice to an agent.

```bash
node skills/chart-design/scripts/chartpick.ts data.csv            # or: bun …
node skills/chart-design/scripts/chartpick.ts data.csv --intent share
node skills/chart-design/scripts/chartpick.ts data.csv --json
node skills/chart-design/scripts/chartpick.ts --list
```

Runs on Node 23+ or Bun. No packages.

## The house rules

These live in the skill and are enforced again by an audit checklist (`references/chart-sins.md`) before anything is called finished:

1. **Bars start at zero.** Always. Lines don't have to.
2. **No dual y-axes.** Same unit on one scale, or two panels.
3. **Pie and donut: four slices, maximum.** Past that it's a bar chart in a costume.
4. **No rainbow.** Six to eight categorical colours, then "Other". One accent colour on the thing the title is about.
5. **Label directly.** Names at line ends, values at bar ends. A legend is the fallback.
6. **Sort bars** unless they are time or ordinal.
7. **Bubble area tracks the number** (`r ∝ √value`), never radius.
8. **Title states the finding** — "Meetings end on the half hour", not "Meeting length distribution".

Plus: no 3D, no gradients, no drop shadows, no library defaults, no rotated labels, no `NaN` coordinates, no external requests. Sample data says it's sample data.

## One file, no dependencies

Each chart is a single `.html` file. Open it by double-clicking. Email it. Print it. Commit it next to the data. There is nothing to install and nothing to break in two years.

- **Edit one block.** Everything you'd want to change — numbers, labels, title, source, theme, highlight — is in `const SPEC = { … }` near the top. The drawing code below it stays put.
- **Two skins.** `paper` (default, warm cream) and `graphite` (dark). Add `?theme=graphite` to the URL to preview, or set `theme` in `SPEC`. Or drop in your own brand tokens — the `THEMES` block is a handful of colour tokens and two font stacks.
- **Built for real screens.** Charts scale to their column. On narrow phones they become a swipeable strip instead of shrinking labels to six pixels. Print styles drop the paper tint.
- **Hover without depending on it.** Every mark has a native tooltip. Nothing important lives only in a tooltip.
- **Accessible by default.** `role="img"` with the finding as the label, real text in the SVG, contrast-checked colours, and no meaning carried by colour alone.
- **A small credit, easily removed.** The `CHART-DESIGN` wordmark in the footer can be turned off with `credit: false`. Keep it or don't; no hard feelings.

## Inside an app, too

Not every chart wants to be a standalone page. `references/frameworks.md` maps the same tokens, rules and fixes onto Recharts, Chart.js, ECharts, Plotly, D3, and matplotlib — what to switch off (animations, default colour cycles, legends), what to keep (zero baselines, direct labels, horizontal grid only), with short snippets for each.

The templates also cover what the chooser can't guess: wide tables, ranked lists with "Other", shared-scale small multiples, diverging bars that read from positive to negative, and stacked shares that actually add to 100.

## Honest limits

- **The demo numbers are invented.** Every template ships with illustrative data and says so in the footer. The skill is told to leave "Illustrative data" in place until real numbers arrive.
- **Static charts, not dashboards.** No filters, no zoom, no live updating. If you need those, you need the libraries in `references/frameworks.md`.
- **25 forms, not 200.** No Sankey, no network graph, no maps. When the data wants one of those, the skill is told to say so instead of faking it.
- **No PNG export built in.** The pages are print-ready; use your browser's "Save as PDF" or a screenshot tool. `tools/shoot-all.mjs` shows how the screenshots in this README were made (headless Chrome or Edge, no extra packages).
- **The chooser is heuristics, not a statistician.** It reads column types, counts and shapes. It will occasionally be wrong about intent — that is what `--intent` is for.

## Repo layout

```text
skills/chart-design/        the skill itself
  SKILL.md                  what the agent reads and follows
  templates/                25 self-contained charts (.html)
  scripts/chartpick.ts      the chooser: data file → template + advice
  references/
    visual-vocabulary.md    which chart for which data relationship
    chart-sins.md           the audit checklist
    craft.md                type, colour, axes, labels, accessibility
    frameworks.md           Recharts, Chart.js, ECharts, Plotly, D3, matplotlib
examples/                   small CSV / TSV / JSON files to try chartpick on
tests/                      chooser tests (node --test)
docs/                       gallery, before/after pages, screenshots, hero
tools/shoot.mjs             headless Chrome screenshots, zero dependencies
```

## Contributing

Issues and pull requests are welcome — especially a new template that follows the house style, or a dataset where the chooser gives silly advice. Run `npm test` and `node tools/shoot-all.mjs` before opening a PR; `CONTRIBUTING.md` has the details.

## License

MIT. Use it, sell it, restyle it, ship it. A star helps other people find it.

---

*If you only read one file in this repo, read [`skills/chart-design/references/chart-sins.md`](skills/chart-design/references/chart-sins.md). It's useful even if you never install the skill.*
