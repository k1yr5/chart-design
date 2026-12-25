# Craft: the house style

Everything here is already implemented in the templates. Read it when you are customising a theme, adapting a chart into another library, or building something the library doesn't cover yet.

---

## 1. Anatomy

Every chart is the same five parts, top to bottom:

```
KICKER            small, uppercase, accent colour, letter-spaced   "Coffee · Illustrative"
Title             serif, large, the finding as a sentence          "Finland gets through 12 kg of coffee per person a year"
Dek               one or two sentences, muted, unit + period       "Apparent coffee consumption per person, kilograms per year…"
Chart             inline SVG, labels in place, direct where possible
Footer            hairline rule, source + note on the left        "Illustrative data · replace with your own numbers"
                  optional "CHART-DESIGN" credit on the right
```

The page background is the theme's `bg` (warm paper in `paper`, charcoal in `graphite`). No cards, no borders around the chart, no shadows. The chart sits on the paper.

## 2. Typography

- **Serif** for the title (and display numbers in waffle/calendar/donut): `"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`. It gives the page its editorial voice on Windows, macOS and Linux without downloading a font.
- **Sans** for everything in the chart and the dek: `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
- **Tabular numerals** on all SVG text (`font-variant-numeric: tabular-nums`) so columns of numbers don't jitter.
- Sizes in the SVG's 880-unit viewBox:

| Element | Size | Weight | Colour |
|---|---|---|---|
| Kicker | 11.5px, uppercase, tracking .15em | 700 | accent |
| Title | clamp(30px, 4.6vw, 43px), line-height 1.1 | 700 | ink |
| Dek | 16.5px, line-height 1.52, max 64ch | 400 | muted |
| Value labels (bars, line ends) | 13–17px | 700 | ink |
| Category / series names | 13–14px | 400–600 | ink (muted when de-emphasised) |
| Axis tick labels | 12px | 400 | muted |
| Annotations | 12.5–13px | 600 | ink (accent only for the mark) |
| Footer, month labels, small print | 10.5–12px | 400 | muted or faint |

- The title is a sentence with no full stop. It should still make sense if you delete the chart.
- The dek says what is measured, in what unit, over what period, and the second-most-important thing in the picture.
- Don't centre the title. Left edge, generous top padding (56px desktop, 36px mobile).

## 3. Colour

### Roles

| Token | Job |
|---|---|
| `bg` | Page paper |
| `ink` | Titles, primary labels, value labels |
| `muted` | Dek, tick labels, de-emphasised names |
| `faint` | Footer, small print, de-emphasised series and old dots |
| `grid` | Hairline gridlines and rules |
| `axis` | Baseline and axis rules |
| `accent` | **The one thing the title is about.** Never decoration |
| `palette` (7) | Categorical marks: teal, dusty blue, ochre, olive, plum, taupe |
| `up` / `down` | Diverging bars only: grew / fell |
| `ramp` (7) | Sequential scale for heatmaps and calendars (a few templates) |
| `other` | The neutral "Other" band in stacked areas |

### The two built-in themes

**paper** (default)

```
bg #f3eee4   ink #1e1c19   muted #5f5a52   faint #7d776b
grid #e2dbcd   axis #c2baab   accent #b8402a
palette  #2b5a60  #b8402a  #c98f2e  #566c8c  #74854f  #875a76  #9a8672
up #2c6a4f   down #b0432f   other #d8d0c2
ramp  #e9e2d4  #d6ddd2  #b9cdc4  #96b7b3  #6f9ea2  #457c88  #1d4d5a
```

**graphite**

```
bg #15171b   ink #ebe6db   muted #a8a296   faint #7d7970
grid #272b31   axis #3c4149   accent #e37a55
palette  #6fb0b6  #e37a55  #dcae58  #8ba0c4  #a3b676  #bd8dab  #b09d86
up #63bd8d   down #e27e69   other #3a3f46
ramp  #1e2126  #20313a  #244550  #2b5b69  #387686  #57a0ab  #9ad0d3
```

### Rules

- **One accent per story.** If two things are accent, neither is. The highlight goes on the bar/line/cell the title talks about.
- **Six to eight categorical colours, then stop.** More groups → top N + "Other" in a neutral or a muted palette colour.
- **Grouped series borrow calm colours.** Teal (`0`) first, then dusty blue (`3`), ochre (`2`), olive (`4`), plum (`5`), taupe (`6`). Reserve `1` (the accent slot in the palette array) for the highlighted series.
- **Text sizes need contrast**: ink on bg ≥ 7:1, muted on bg ≥ 4.5:1, accent on bg ≥ 4.5:1 when accent is used for text (kickers). Accent on a dark fill is fine for *labels inside that fill* only when luminance check `textOn()` says so — the templates already switch between `#1e1c19` and `#fbf8f1`.
- **Never colour alone.** Diverging bars carry a +/− sign and left/right position. Series carry direct labels. Colour-blind readers and grey printouts get the whole story.
- **Sequential ramps are one hue, light to dark** (paper) or dark to light (graphite). No rainbow maps, no red–green scales.

## 4. Axes and grid

- Bars and filled areas: baseline at **zero**. Lines and dots: crop the axis when the story lives in the top half, and let the tick labels say so.
- Three to five ticks. Round numbers (0, 10, 20, 30 — or 0, 250, 500, 750, 1,000). `niceScale()` in every template does this.
- Horizontal gridlines only, `grid` colour, 1px. No vertical grid except in dot-based horizontal charts (lollipops, dumbbells, box plots) where the scale runs along the top.
- One `axis` line: the baseline (or the zero line for diverging bars). No top spine, no right spine, no chart box.
- Tick labels carry the unit where it helps (`20%`, `$80`, `20 min`), otherwise the unit lives in the dek.
- Reference lines are dashed (`3 5`), `axis` colour, with a small muted label at one end ("2019 level 8.3%", "50%").

## 5. Labels and annotation

- **Direct labels beat legends.** Series names at line ends (`line-multi`), names inside bands (`area-stacked`), values at bar ends (`bar`, `bar-ranked`, `lollipop`, `dumbbell`, `bar-diverging`).
- When end labels would collide, nudge them apart (`spreadLabels`) and, if the label moved more than 1.5px from its mark, draw a thin leader line in the series colour. The templates do this; keep it if you edit data.
- Value labels are bold and in `ink`, never in the mark colour on light paper (contrast).
- One annotation per chart, two at most. It is a full phrase in `ink`, weight 600, placed in empty space or connected with a hairline. Good annotations: the peak ("Peak: 27.1% · 2021 Q3"), a crossing ("2021–22 · Streaming passes cable"), a reference level, the start and end of a stack.
- Labels are text, not images, with a `<title>` on every interactive mark so hovering gives the exact value.

## 6. Numbers and units

- Round to the precision that exists. Percentages: whole numbers unless the difference is in the decimals. Money: one currency, one suffix (`$924M`, `$15.60`).
- Thousands separators: `1,200`. Compact only when the axis would get long: `48k`, `1.2M`.
- Minus sign for negatives: the proper `−` (U+2212) in labels, with a `+` on positives in diverging and delta charts.
- Share is `%`; change in a share is **percentage points** ("+8 pts"), not percent.
- Say the sample size in the dek or the source line when it is small or surprising.
- Demo numbers stay labelled as illustrative. A chart is not a place to invent facts.

## 7. Layout and responsiveness

- Content column: `max-width: 920px`, 40px side padding (20px on mobile), 56px top padding.
- SVG: `viewBox="0 0 880 H"` where `H` is 396–520 depending on the chart; `width: 100%` so it scales.
- Below ~660px the chart keeps its minimum width inside a horizontal scroll container (`.plot { overflow-x: auto }`, `svg { min-width: 660px }`). Labels stay legible instead of shrinking to 6px.
- Generous vertical rhythm: 14px from kicker to title, 14px title to dek, 28px dek to chart, 18px chart to footer rule.
- The footer sits inside the 920px column with a hairline top border: left `source · note`, right the credit.

## 8. Motion, print, interaction

- No entrance animations. Static, screenshot-ready at first paint.
- Hover: subtle opacity shift on marks (`.mark:hover`), native `<title>` tooltips. No tooltips required to read the chart.
- `@media print` drops the paper tint so charts print on white without a grey box.
- The file has no network activity: no fonts, no scripts, no trackers.

## 9. Accessibility

- `<svg role="img" aria-label="<the title>">` on every chart.
- Text stays real `<text>` in the SVG (selectable, screen-readable), not converted to paths.
- Contrast floors from §3 apply.
- Meaning never rides on colour alone (signs, position, direct labels).
- Hover tooltips are additive; the static page is complete without them.

## 10. Themes and brand edits

To restyle: change values in `THEMES.paper` (or `.graphite`) at the top of a template — the same nine keys plus `palette`, `up`, `down`, and optionally `other` / `ramp`. Do not edit CSS geometry for colour work.

Checklist for a brand palette:

1. `bg` and `ink` first (7:1 or better). Paper tints work best when they are barely tinted (2–5% chroma).
2. `muted` — pick from the brand's grey scale, not pure grey if the brand greys are warm/cool.
3. `accent` — the loudest brand colour that passes 4.5:1 on `bg` for text. Keep it for one thing per chart.
4. `palette` — pull six or seven categorical colours with similar lightness; avoid near-identical neighbours (indigo vs blue).
5. `up` / `down` — green and red from the brand if they exist, otherwise the theme defaults.
6. If the brand is dark-only, adapt `graphite` instead of `paper` and add `?theme=graphite` or set `theme: 'graphite'`.
7. Preview one busy template (treemap or bubble) and one quiet one (line) before rolling the tokens into the rest.

## 11. Credit

The footer's right side carries a small `CHART-DESIGN` wordmark. It is part of the house look and it helps other people find the library. Turn it off per chart with `credit: false` in `SPEC` when the user asks; never switch it off without being asked.
