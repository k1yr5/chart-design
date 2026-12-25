# Chart sins

The checklist a chart has to survive before it ships. The first group makes a chart *wrong*; the second makes it *hard to read*; the third is what separates a chart from a screenshot of a library demo.

Run it by eye on the finished page. If you have a headless browser, take a screenshot and check the same list on the picture: collisions and clipped labels only show up when rendered.

---

## A. Stop-ship sins (the chart lies or misleads)

| # | Sin | Instead |
|---|---|---|
| A1 | **Bars that don't start at zero.** Shortening a bar axis multiplies the apparent difference. | Bars and filled areas start at 0. Every time. If the change is small and the baseline is boring, use a line or dots. |
| A2 | **Two y axes.** One chart, two scales, any argument you like. | Index both series to 100, draw two stacked panels, or show one measure. |
| A3 | **Bubble radius scaled to the number.** Double the value and the circle looks four times bigger. | `r = k · √value` (the bubble template already does this). Keep the size key visible. |
| A4 | **3D, perspective, tilted pies, exploded slices.** Decoration that distorts. | Flat 2D. Always. |
| A5 | **Cherry-picked window.** Starting the axis at the one bad month (or the one good year). | Show the full relevant period; if you crop, say why in the dek. |
| A6 | **Percent vs percentage points.** "Up 5%" when a share went from 20% to 25%. | Share moving 20% → 25% is "+5 percentage points". Percent change is +25%. |
| A7 | **Cumulative and per-period mixed** in one series, or sum-of-shares that doesn't reach 100. | Check the arithmetic before drawing. If rows are shares, they add to 100; if not, they are not a share chart. |
| A8 | **Unequal bins or uneven intervals drawn evenly.** | Equal bin widths in a histogram; real gaps on a time axis, or say the points are evenly spaced samples. |
| A9 | **Correlation sold as cause.** A dotted trend line through a cloud becomes "X drives Y". | "Moves with", "is associated with", "tracks". Put `r` in the dek and call it correlation. |
| A10 | **Sample or invented data passed off as fact.** | Leave "Illustrative data" in the source line until real numbers replace it. Never attach a real organisation's name to demo numbers. |

## B. Hard-to-read sins (the chart makes the reader work)

| # | Sin | Instead |
|---|---|---|
| B1 | **Pie or donut with five or more slices.** | `bar-ranked.html`, `waffle.html`, or `bar-100.html`. Four slices is the ceiling. |
| B2 | **Rainbow palette / a new colour for every row.** | 6–8 categorical colours at most, then "Other". One accent colour for the thing the title talks about; muted palette colours for the rest. |
| B3 | **A legend for two to five series.** | Label lines directly at their right ends. Legends are for when direct labels are impossible. |
| B4 | **Tilted or vertical x-axis labels.** | Turn the bars horizontal (`bar-ranked.html`). Rotated text is a sign the form is wrong. |
| B5 | **Gridlines in both directions, heavy axes, boxes around the plot.** | Horizontal gridlines only, hairline `grid` colour, one `axis` line on the baseline, nothing on top or right. |
| B6 | **Every data point labelled, or none.** | Label the ends and the outliers; let the axis carry the rest. |
| B7 | **Unsorted categories** when size is the story. | Sort biggest first. Keep natural order only for time, stages, and ordinal buckets. |
| B8 | **No "Other" bucket.** Twelve thin slivers fighting for labels. | Top N + "Other" (N ≈ 7 for bars, 5 for lines, 5 for stacked areas). Say how many are in Other. |
| B9 | **Zero contrast in emphasis.** Every bar the same weight, the title talks about one of them. | Highlight the one. Accent colour, heavier label, maybe a ring. |
| B10 | **Label collisions and clipped text.** Labels stacked on each other or running off the frame. | Move them apart (the templates' `spreadLabels` and `dx`/`dy` exist for this), shorten them, or drop the least important one. Look at the render. |
| B11 | **Library defaults.** Cobalt-and-orange palette, rounded bars with shadows, `Chart 1` titles. | The house themes, or the brand tokens. |
| B12 | **Colour as the only code.** Red vs green for gainers and losers, grey print-out, colour-blind readers. | Sign and position already carry direction; add direct labels or ± signs so colour is a bonus, not the message. |

## C. Craft sins (the chart is technically fine and forgettable)

| # | Sin | Instead |
|---|---|---|
| C1 | **Title names the variables**: "Revenue by region, 2020–2026". | Title states the finding: "The south doubled while the north stalled". |
| C2 | **No unit anywhere.** Percent? Thousands? Millions of what? | Unit in the dek and on the axis or value labels. |
| C3 | **No time range, no source.** | `Source: …` line under the chart; say when the data is from. |
| C4 | **Decimals the data doesn't have.** 61.37% from a survey of 40 people. | Round to the truth: `digits`, whole numbers for small counts, one decimal for percentages. |
| C5 | **A flat, centred paragraph title** with the chart squeezed to the bottom. | Editorial hierarchy: kicker, serif finding, dek, chart, footnote. |
| C6 | **An annotation that repeats the title** ("Peak!" next to the obvious highest bar). | One annotation that adds something: the cause, the comparison, the number behind the shape. |
| C7 | **No highlighted or muted state** in a multi-series chart. Everything is equally loud. | Highlight one (accent, thicker line), mute the rest (palette or faint, thinner, maybe dashed). |
| C8 | **Numbers formatted differently in the same chart.** `1,200` beside `3.4k` beside `1200000`. | One format per chart. |
| C9 | **Whitespace stuffed or starved.** 30px bars with 4px gaps; or 3 bars lost in a 500px frame. | Let the templates' margins and bar widths do their job; don't compress bars to fit 20 categories. |
| C10 | **Interactivity as a crutch.** The value is only in a tooltip; the static picture says nothing. | Every important number must be visible without hover. Tooltips are a bonus, not the chart. |
| C11 | **Animation that leaves the screenshot mid-flight**, or a load-in that delays the number. | This house style is static. Hover states only. |
| C12 | **External requests.** Google Fonts, a chart library CDN, an image host. | Self-contained file. Offline, clean console, no network tab. |

---

## The five-minute audit

Answer these twelve out loud about the finished chart. One "no" means go back.

1. Does the title state a finding, not a topic?
2. Is the unit and the time period visible without guessing?
3. Do all bars start at zero (or is the chart a line/dot form where zero is not required)?
4. Is there exactly one y-axis per panel?
5. Are there six or fewer categorical colours besides "Other", with one clear accent?
6. Is every label readable — nothing rotated, colliding, clipped, or stacked on a line?
7. Are bars sorted unless they are time or ordinal?
8. Is the "Other" bucket present and named if groups were trimmed?
9. Are pies/donuts four slices or fewer?
10. Would the chart still make sense printed in grey (signs, positions and labels carry the meaning)?
11. Is the source line honest — real source, or "Illustrative data"?
12. Did you actually look at the rendered page?

## Redesigning a chart someone else made

When the user hands over a bad chart and asks to fix it:

1. Name at most three sins from this list, in plain words, in the reply. No lecture.
2. Rebuild it in the closest template with the same data.
3. In the report, say what changed: "switched to horizontal bars and sorted, dropped the legend for end labels, one accent colour on the 2026 bar, title now says the finding."

Never just restyle a misleading chart. If it has a truncated bar axis or a dual axis (A1, A2), changing the form is not optional.
