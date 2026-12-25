# Visual vocabulary

What to make, given what the data is trying to say. Nine relationships, the charts that serve them, the limits, and what to do when the data outgrows the first choice.

If you want a quick mechanical answer, run `node scripts/chartpick.ts data.csv`. This page is the thinking behind its rules.

---

## Quick matrix

| Your data looks like | Say it is | Make | Template |
|---|---|---|---|
| date + 1 number, 5+ rows | change over time | annotated line | `line.html` |
| date + 1 number, 3–4 rows | levels at a few moments | columns | `bar.html` |
| date + 1 number + 2–5 groups | change, compared | multi-line | `line-multi.html` |
| date + 1 number + 6–15 groups | change, many things | small multiples | `line-small-multiples.html` |
| date + 1 number + groups, shares of a total | mix over time | stacked areas | `area-stacked.html` |
| date + groups + shares, under 8 periods | exact shares | 100% stacked columns | `bar-100.html` |
| category + 1 number, ≤ 8 short names | compare | columns + highlight | `bar.html` |
| category + 1 number, long names or 9+ rows | rank | sorted horizontal bars | `bar-ranked.html` |
| category + 1 number, 10–25 rows, want light | rank | lollipop | `lollipop.html` |
| category + 2 numbers, same unit | before/after | dumbbell | `dumbbell.html` |
| category + 2 moments (years, before/after) | movement | slope | `slope.html` |
| 1 share, or 2–3 parts of 100 | one number to remember | waffle | `waffle.html` |
| 3–4 parts of a whole with a real total | parts of a whole | donut (on a leash) | `donut.html` |
| many pieces of a whole, no order | composition | treemap | `treemap.html` |
| start + signed changes + end | what moved it | waterfall | `waterfall.html` |
| ordered stages with counts | drop-off | funnel | `funnel.html` |
| 1 number, many rows | distribution | histogram | `histogram.html` |
| 1 number, 4–6 groups | distribution, compared | box plots | `box-plot.html` |
| 2 numbers per row, 20+ rows | relationship | scatter | `scatter.html` |
| 2 measures following one thing through time | trajectory | connected scatter | `connected-scatter.html` |
| 3 numbers per row | relationship + weight | bubble | `bubble.html` |
| 2 categories + 1 number in cells | pattern in a grid | heatmap | `heatmap.html` |
| 1 year of daily numbers | streaks and seasons | calendar | `calendar.html` |
| signed changes (growth and decline) | around zero | diverging bars | `bar-diverging.html` |
| ranks at 3–6 moments | who moved | bump | `bump.html` |

---

## 1. Change over time

**Line** — the default for a measure over time. Lines encode position, so the y axis does not have to start at zero; crop it when the movement lives in the top half, and say so. Keep 5 to 60 points. More than 60 usually means subdivide or smooth with a clear note.

- `line.html`: one series. Annotate the peak and print the last value at the end — those are the two numbers a reader remembers.
- `line-multi.html`: two to five series. Label at the right ends, highlight the one your title is about, mute or dash the boring ones. Add a ring where the two main series cross; crossings are stories.
- `line-small-multiples.html`: six to fifteen series. One scale for every panel — that is the whole point, so panels compare honestly. Order the panels by something meaningful (peak, latest value), not alphabetically, unless lookup is the job.
- `area-stacked.html`: parts of a total over time. Rows should add to 100. Put the band your story is about on the baseline, print names and end values inside the bands, and don't go past five bands.
- `slope.html`: exactly two moments (or before/after). Best with five to nine items. It shows rank and movement at once; labels get nudged apart automatically.
- `bump.html`: ranks across three to six moments, seven lines at most. Every moment must use each rank exactly once.

**Don't**: use a pie for change, put twelve lines on one plot, or connect categorical dots.

## 2. Ranking and magnitude

- `bar.html`: vertical columns, up to eight categories, short names (about 12 characters on average), sorted biggest first, one bar in the accent colour, values printed above the bars.
- `bar-ranked.html`: horizontal bars for long names or nine to thirteen items. Names on the left, values at the bar ends.
- `lollipop.html`: a stem and a dot instead of a heavy bar. Ten to twenty-five rows; it keeps long lists light.
- `bar-diverging.html`: signed values (growth and decline, surplus and deficit). Sorted from the most positive to the most negative; green for positive, red for negative, in the theme's `up` / `down` colours.

Bars encode length, so the axis starts at zero. No exceptions. If you need to show a tiny change in a big number, that is a line or a dot plot, not a truncated bar.

**Don't**: tilt x labels — flip to horizontal bars instead; sort alphabetically when size is the story; print decimals that the data doesn't have.

## 3. Part-to-whole

- `waffle.html`: one hundred squares, one share. The most memorable way to show a single percentage, and the right home for a two- or three-part split.
- `donut.html`: only when there are three or four slices, they really are parts of one total, and the exact values matter. Biggest slice first, clockwise from twelve o'clock. A key with amounts beats labels crowded around the ring.
- `bar-100.html`: 100% stacked columns over time. Three or four parts, rows adding to 100. Name the last column in the margin.
- `bar-stacked.html`: totals over a few periods split into parts. Use when the total trend matters as much as the mix; say the totals on top.
- `treemap.html`: many pieces of a whole with no natural order (budgets, sectors, file sizes). Eight to fourteen tiles; big tiles carry their own labels.
- `funnel.html`: not strictly part-to-whole, but the same family: ordered stages with counts and the share of the top.

**Hard limits**: pie or donut past four slices is out. Five slices is a bar chart asking for help. Never compare two pies side by side.

## 4. Deviation and before/after

- `dumbbell.html`: two points per row, joined by a hairline. The two numbers must share a unit. Sort by the second value; grey dot for the old, coloured dot for the new.
- `slope.html`: when the two numbers are two moments and the connecting lines are the point.
- `waterfall.html`: a start value, the signed moves, the end value. Five to eight steps. Totals are full columns; deltas float and are linked by dotted connectors.
- `bar-diverging.html`: one signed number per category around a zero line.

## 5. Distribution

- `histogram.html`: one number, equal-width bins, counts or shares. Bins are contiguous; highlight the bins the story is about and say what one bin is.
- `box-plot.html`: four to six groups; five numbers each (10th percentile, q1, median, q3, 90th percentile). Labels get a tidy column on the right.
- One number with no groups and fewer than 20 rows? A sentence with median and range may be the better chart.

**Don't**: use a bar chart of every raw value; use a pie for distribution; hide the sample size.

## 6. Correlation

- `scatter.html`: two numbers per row, 20 to 80 points. Label the handful of points that carry the story, with `dx` / `dy` nudges. A dotted trend line (log or linear) is optional and always a summary, never a cause. Report `r` in the dek only if you also say "correlation".
- `connected-scatter.html`: two measures, one thing (a country, a company, a team) moving through time. Three or four paths maximum. The dotted cross at the starting point makes the direction of travel readable.
- `bubble.html`: scatter plus a third number as circle area. Area — not radius — tracks the number. Always show the size key.

**Don't**: claim cause from a cloud of dots; let dots overlap into an ink blob (lower the fill opacity for plain dots and keep labels on top); connect points in a scatter that has no time order.

## 7. Matrix and calendar

- `heatmap.html`: one number per cell across two dimensions. Rows × columns like weekday × hour, region × quarter. Values on one 0–100 index or a clean scale; sequential ramp, never rainbow; ring the cell your title mentions.
- `calendar.html`: a year of daily values. One square per day, Monday-start weeks, month labels on top, a summary count and the longest streak underneath.

## 8. Flow

`funnel.html` covers stage drop-off. For true flows between nodes (budgets moving between departments, energy from source to use) a Sankey is the right picture — this library doesn't ship one, and a fake stacked bar is not a substitute. Say so, or reach for a diagram tool.

## 9. When in doubt

1. Write the sentence you want the reader to say out loud. "X is biggest." "X overtook Y." "Most X are under Y."
2. Find the row in the matrix above whose "Say it is" column matches that sentence.
3. If two template candidates remain, pick the one with fewer moving parts.

## Upgrade paths (when the data outgrows the chart)

| You started with | The data grew | Move to |
|---|---|---|
| bar, 6 categories | 14 categories | `bar-ranked.html` — top 12 + "Other" if it goes past 13 |
| bar-ranked | 30+ rows | top 12–15 only; say what was left out |
| line-multi, 4 lines | 9 lines | `line-small-multiples.html`, top 9–12 by latest value or peak |
| donut, 4 slices | 7 slices | `bar-ranked.html` or `waffle.html` + a table |
| stacked areas, 4 bands | 7 bands | top 4 bands + "Other", or `line-small-multiples.html` |
| scatter, 2 clusters | 3 measures | `bubble.html` with a size key |
| slope, 2 years × 12 items | long names | `dumbbell.html` |
| histogram, 200 bins | too spiky | 10–20 bins; fewer on mobile-width embeds |
