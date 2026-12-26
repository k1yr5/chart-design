# Changelog

Newest first. Versions follow the plugin manifest; the templates are meant to be copied, so breaking changes are noted loudly.

## [Unreleased]

### Fixed

- `chartpick` no longer reads doubled signs as positive numbers: `--5`, `+-5`, `- -5` and `(-5)` are refused instead of coming back as `5`, and a sign inside accounting parentheses no longer flips the value positive.
- `chartpick` reads accounting negatives that carry a currency symbol, including `(1,200)`, `($1,200)` and `-$5`; they used to fall through as categories.
- `chartpick` reads month-name dates such as `Jan 15, 2024` and `15 Jan 2024` as dates instead of groups.
- `chartpick` rejects impossible calendar days like `2024-02-31` instead of letting `Date.UTC` roll them into March.
- `chartpick` reads ISO timestamps such as `2024-01-15T10:30:00Z`, with optional fractional seconds and `Z` / `+02:00` / `-0500` offsets, as dates instead of treating the column as categories.
- `chartpick` rejects unknown short options such as `-x` or `-j` with `unknown option -x. Try --help.` instead of looking for a data file with that name; a lone `-` still reads from stdin.
- The test suite in `tests/chartpick.test.ts` is now 36 checks (up from 30), covering the parser fixes above.

## 1.0.0 — 2026-12-25

First public version. Twenty-five templates, one chooser, one opinionated house style.

### Added

- **25 self-contained chart templates** in `skills/chart-design/templates/`: `line`, `line-multi`, `line-small-multiples`, `area-stacked`, `slope`, `bar`, `bar-ranked`, `lollipop`, `bar-stacked`, `bar-100`, `waffle`, `donut`, `treemap`, `waterfall`, `funnel`, `histogram`, `box-plot`, `scatter`, `connected-scatter`, `bubble`, `heatmap`, `calendar`, `bar-diverging`, `dumbbell`, `bump`. Each one is a single HTML file with inline CSS and SVG, demo data labelled as illustrative, and one `SPEC` block to edit.
- **`scripts/chartpick.ts`** — a zero-dependency chooser. Reads CSV, TSV or JSON, sniffs column types (dates, years, quarters, weeks, currencies, percentages), and recommends a template with reasons, alternatives, things to avoid and rules for that dataset. Flags: `--intent`, `--json`, `--list`, `--help`. Runs on Node 23+ or Bun.
- **Two themes** — `paper` (warm cream, ink, vermilion accent) and `graphite` (charcoal, warm white, coral accent). Switch with `?theme=graphite` or the `theme` field in `SPEC`.
- **References**: `visual-vocabulary.md` (chart chooser by intent, with upgrade paths), `chart-sins.md` (the audit checklist), `craft.md` (type, colour, axes, labels, numbers, accessibility), `frameworks.md` (applying the house style inside Recharts, Chart.js, ECharts, Plotly, D3 and matplotlib).
- **`docs/gallery.html`** — every template in one page with a paper/graphite switch.
- **`docs/hero.png`** — before/after of the same twelve numbers, built from `docs/before.html` and `docs/after.html`.
- **`tools/shoot.mjs`** and **`tools/shoot-all.mjs`** — zero-dependency screenshots through local Chrome or Edge (DevTools protocol). No Playwright, no Puppeteer.
- **Tests** — 30 checks in `tests/chartpick.test.ts` covering the parsers, every branch of the chooser, the example files, error messages, the plugin manifests, and the promise that the library table, the template folder, the gallery, `SKILL.md` and the README all agree.
- Plugin manifests for Claude Code, Codex and the `.agents` marketplace format.

### Notes

- No Sankey and no maps. A fake stacked bar is not a flow diagram; the skill says so and stops.
- The demo numbers in every template are invented on purpose. They stay labelled "Illustrative data" until someone replaces them.
- The changelog is hand-written. If a date is wrong, blame the person who typed it, not a generator.
