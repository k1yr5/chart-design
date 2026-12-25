# Contributing

Thanks for being here. This repo is small on purpose and has strong opinions. The short version: read the house style, keep templates self-contained, test the chooser, look at your screenshot before you open the PR.

## Setup

You need Node 23+ (or Bun) and, for screenshots, Chrome or Edge. There is nothing to install:

```bash
node --test tests/chartpick.test.ts     # the test suite
node tools/shoot-all.mjs           # render every template to docs/screenshots/
node tools/shoot-all.mjs bar line  # only templates whose name contains bar or line
node tools/shoot.mjs docs/hero.html docs/hero.png --width 1600 --height 400
```

## Ground rules

1. **House style first.** Every template has to survive `skills/chart-design/references/chart-sins.md`. If a PR adds a chart with a truncated bar axis, a fifth donut slice or tilted labels, it will be sent back with a smile.
2. **Self-contained means self-contained.** One `.html` file, inline CSS and SVG, no `<script src>`, no stylesheets, no web fonts, no network requests. The only URL allowed inside a template is the SVG namespace. A test enforces this.
3. **Edit one block.** Every number and label lives in `SPEC`. Drawing code reads from it. No hard-coded data inside the layout.
4. **Sample data is labelled.** `source: 'Illustrative data'` stays until a template ships with a real, cited dataset. Titles must describe the demo data truthfully — no claim the numbers don't support.
5. **Look at it.** Render the template and inspect the PNG. Collisions, overflow and clipped labels are only obvious in pixels.
6. **Plain English in the repo.** Comments explain *why*. No emoji in code or docs (the "before" parody page is the one allowed exception).

## Adding a template

1. Copy the closest existing template in `skills/chart-design/templates/` and give it a short kebab-case name (`dot-plot.html`).
2. Rewrite `SPEC` with demo data that makes the chart's point, a kicker, a finding-as-title, a dek with unit and period, and `source: 'Illustrative data'` + a note.
3. Keep the shared CSS block, the `THEMES` block and the chrome exactly as the other templates have them. `theme`, `?theme=graphite`, `credit: false`, the footer and the `<title>` tooltips should work without thinking.
4. Respect the form's limits: an entry in `references/visual-vocabulary.md` (what it is for, max groups, upgrade path), and a row in the map in `SKILL.md`.
5. Wire it in everywhere — the tests check that these agree:
   - `skills/chart-design/scripts/chartpick.ts` → `TEMPLATES`
   - `docs/gallery.html` → `CHARTS`
   - `skills/chart-design/SKILL.md` → template map
   - `README.md` → the grouped list
6. Add a chooser test in `tests/chartpick.test.ts` that reaches the new template (a small inline CSV is enough), plus any `chartpick` rule that recommends it.
7. Run `node --test tests/chartpick.test.ts` and `node tools/shoot-all.mjs <name>`. Commit `docs/screenshots/<name>.png` with the template.

The template count in `tests/chartpick.test.ts` and in `docs/gallery.html` / `README.md` is deliberate — bump it when you add one.

## Changing the chooser

`scripts/chartpick.ts` is one file with no dependencies. When you change a rule:

- add or update a test that pins the new advice (use the `--json` output, it is stable),
- keep `--help` honest if you add a flag or an input shape,
- make sure the prose output still wraps at 84 columns.

Heuristics beat machine learning here. If a rule needs a paragraph to explain, it probably needs a simpler rule.

## Changing the house style

House style changes are bigger than feature PRs because they touch every template. Open an issue first, explain the problem with a screenshot, and expect to update the shared CSS across all templates in the same PR.

## Regenerating docs images

- `docs/screenshots/*.png` come from `node tools/shoot-all.mjs`.
- `docs/before.png` and `docs/after.png` come from `docs/before.html` and `docs/after.html`. `after.html` is the `bar-ranked.html` template with the regional-sales numbers swapped in; if you change that template's chrome, regenerate `after.html` the same way (same CSS block, new `SPEC`).
- `docs/hero.png` comes from `docs/hero.html` at 1600px wide.

## Reporting bugs and bad advice

The most useful bug report is a small CSV attached to the issue plus the chooser's output: "it said `line-multi.html`, it should have said `slope.html`, here's the file." For template bugs, a screenshot of the broken render is worth more than a paragraph.

## License

By contributing you agree your work ships under the MIT license in `LICENSE`.
