# When the chart lives inside an app

The templates are standalone HTML pages. When the user needs the chart **inside** their codebase — a React component, a dashboard, a notebook, a PDF pipeline — don't drop an `.html` file into a repo that expects a component. Apply the same rules in the library they already use.

Start with the house tokens, then the universal fixes, then the library section.

## The tokens (paper theme)

```js
export const tokens = {
  bg: '#f3eee4', ink: '#1e1c19', muted: '#5f5a52', faint: '#7d776b',
  grid: '#e2dbcd', axis: '#c2baab', accent: '#b8402a',
  palette: ['#2b5a60', '#b8402a', '#c98f2e', '#566c8c', '#74854f', '#875a76', '#9a8672'],
  up: '#2c6a4f', down: '#b0432f',
};
```

On dark surfaces use `graphite` from `references/craft.md`. On the app's own background, keep `accent`, `palette`, `muted` and the rest as they are unless the brand says otherwise — `bg` only matters to the standalone pages.

## What to switch off in every library

- **Animations.** `isAnimationActive={false}`, `animation: false`, `transition: 0`. Dashboards get mounted and unmounted constantly; six charts animating in is nausea.
- **Default colours.** Every library ships a categorical palette that looks like every other dashboard. Override it with `palette`.
- **Legends for ≤ 5 series.** Recharts and ECharts can't easily put labels at line ends without custom code — if so, a horizontal legend at the top-left with small type is acceptable. Never a legend box inside the plot area, never a bordered legend.
- **Top and right spines**, vertical gridlines, axis lines on line charts, tick marks on the x axis (keep the baseline).
- **Tooltip as the only carrier of numbers.** Put the value labels and the last-value labels on the chart itself.
- **3D, gradients, glow, drop shadows, rounded bars with 12px radii.**

## Keep in every library

- Bars start at zero (`beginAtZero: true`), lines don't have to.
- One y axis. Two units → transform to index (100) or two charts.
- 3–5 y ticks, round numbers; gridlines horizontal only in `grid` colour.
- Axis ticks in `muted`, 12px, tabular numerals.
- Highlight bar/series in `accent`; the rest in `palette[0]` (or muted greys).
- The chart's title is the finding, outside the chart component (an `<h3>` / kicker block above), not the library's built-in title.
- Source line under the component. Small, muted.
- `role="img"` + `aria-label` on the wrapper; a visually hidden table or summary for serious dashboards.

---

## Recharts (React)

```jsx
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, LabelList, Cell, Tooltip } from 'recharts';
import { tokens as t } from './chartTokens';

const highlight = 'Bug fixes';

export function PromptMix({ data }) {
  return (
    <div role="img" aria-label="Bug fixes eat a third of every agent session">
      <ResponsiveContainer width="100%" height={360}>
        <BarChart data={data} margin={{ top: 28, right: 12, bottom: 4, left: 0 }} barCategoryGap="34%">
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: t.axis }}
                 tick={{ fill: t.muted, fontSize: 12 }} interval={0} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: t.muted, fontSize: 12 }}
                 tickFormatter={(v) => `${v}%`} width={44} />
          <Tooltip cursor={{ fill: 'rgba(30,28,25,0.05)' }} />
          <Bar dataKey="value" isAnimationActive={false} radius={[2, 2, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.label === highlight ? t.accent : t.palette[0]} />
            ))}
            <LabelList dataKey="value" position="top" formatter={(v) => `${v}%`}
                       style={{ fill: t.ink, fontWeight: 700, fontSize: 14 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
```

- Lines: `<Line type="monotone" dot={false} strokeWidth={2.4} isAnimationActive={false} />`; add one `<Line>` in `t.accent`, the rest in palette colours.
- Give the last point a label with a custom `dot` or a tiny `<ReferenceDot>`.
- Delete `<Legend />` when you can label ends; if you keep it, `verticalAlign="top" align="left" iconType="circle" iconSize={8}`.

## Chart.js (v4)

```js
import { Chart } from 'chart.js/auto';

const t = { accent: '#b8402a', teal: '#2b5a60', ink: '#1e1c19', muted: '#5f5a52', grid: '#e2dbcd', axis: '#c2baab' };

new Chart(canvas, {
  type: 'bar',
  data: {
    labels: ['Bug fixes', 'New features', 'Refactors', 'Tests', 'Docs', 'Setup', 'Other'],
    datasets: [{
      data: [32, 24, 13, 11, 10, 6, 4],
      backgroundColor: [t.accent, t.teal, t.teal, t.teal, t.teal, t.teal, t.teal],
      borderRadius: 2,
      categoryPercentage: 0.66,
      barPercentage: 1,
    }],
  },
  options: {
    responsive: true,
    animation: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false }, border: { color: t.axis }, ticks: { color: t.muted, font: { size: 12 } } },
      y: {
        beginAtZero: true,
        grid: { color: t.grid },
        border: { display: false },
        ticks: { color: t.muted, font: { size: 12 }, callback: (v) => `${v}%` },
      },
    },
  },
});
```

- Value labels above bars: `chartjs-plugin-datalabels` (`anchor: 'end', align: 'end', color: t.ink, font: { weight: 700 }`).
- Doughnut: `cutout: '66%'`, `borderWidth: 2`, `borderColor: bg`, `plugins.legend.position: 'right'`. And only with ≤ 4 slices.
- Line: `tension: 0.2`, `pointRadius: 0`, `pointHoverRadius: 4`, `borderWidth: 2.4`, `spanGaps: true`.

## Apache ECharts

```js
const t = { accent: '#b8402a', teal: '#2b5a60', ink: '#1e1c19', muted: '#5f5a52', grid: '#e2dbcd', axis: '#c2baab' };

option = {
  animation: false,
  grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
  xAxis: {
    type: 'category',
    data: labels,
    axisTick: { show: false },
    axisLine: { lineStyle: { color: t.axis } },
    axisLabel: { color: t.muted, fontSize: 12 },
  },
  yAxis: {
    type: 'value',
    axisLine: { show: false },
    splitLine: { lineStyle: { color: t.grid } },
    axisLabel: { color: t.muted, fontSize: 12, formatter: '{value}%' },
  },
  series: [{
    type: 'bar',
    barWidth: '62%',
    data: values.map((v, i) => ({
      value: v,
      itemStyle: { color: i === 0 ? t.accent : t.teal, borderRadius: [2, 2, 0, 0] },
      label: { show: true, position: 'top', color: t.ink, fontWeight: 700, formatter: '{c}%' },
    })),
  }],
};
```

- Lines: `smooth: 0.25`, `symbol: 'none'`, `lineStyle: { width: 2.4 }`, `endLabel: { show: true, formatter: (p) => p.seriesName, color: t.ink, fontSize: 13 }` and `color: [t.teal, t.accent, ...]`.
- Heatmap: `visualMap: { show: false }` or a stepped `inRange.color` ramp from `craft.md`; `itemStyle: { borderColor: bg, borderWidth: 3, borderRadius: 3 }`.
- Remove `toolbox`, `dataZoom` on small charts, and the default title.

## Plotly (JS or Python)

```python
import plotly.graph_objects as go

t = dict(accent="#b8402a", teal="#2b5a60", ink="#1e1c19", muted="#5f5a52", grid="#e2dbcd", axis="#c2baab")

fig = go.Figure(go.Bar(
    x=labels, y=values,
    marker_color=[t["accent"] if x == "Bug fixes" else t["teal"] for x in labels],
    text=[f"{v}%" for v in values], textposition="outside",
    textfont=dict(color=t["ink"], size=14),
))
fig.update_layout(
    plot_bgcolor="rgba(0,0,0,0)", paper_bgcolor="rgba(0,0,0,0)",
    font=dict(family="Georgia, serif", color=t["ink"]),
    showlegend=False, bargap=0.36,
    margin=dict(l=8, r=8, t=28, b=8),
    xaxis=dict(showgrid=False, linecolor=t["axis"], tickfont=dict(color=t["muted"])),
    yaxis=dict(gridcolor=t["grid"], zerolinecolor=t["axis"], tickfont=dict(color=t["muted"]), ticksuffix="%"),
)
```

- In JS, `Plotly.react(el, data, layout, { displayModeBar: false, staticPlot: false })`.
- Kill the mode bar in static exports; don't ship Plotly's default blue-to-orange colourway.

## D3 / hand-written SVG

Follow the templates: a linear or band scale, a `nice()`-style rounded axis top (`niceScale()` in any template), and drawing order = grid, axis, marks, labels, annotations.

- Band scale padding 0.3–0.4 for bars; `scaleBand` labels centred with `text-anchor: middle`.
- Horizontal gridlines only: `.tickSize(-width)` on the y axis, then remove the path (`axis.select('.domain').remove()`).
- `shape-rendering: crispEdges` on gridlines; tabular numerals on text.
- Text is `fill` from tokens, never black.

## matplotlib / seaborn (notebooks, reports)

```python
import matplotlib.pyplot as plt

T = dict(bg="#f3eee4", ink="#1e1c19", muted="#5f5a52", grid="#e2dbcd", axis="#c2baab", accent="#b8402a", teal="#2b5a60")

plt.rcParams.update({
    "figure.facecolor": T["bg"], "axes.facecolor": T["bg"],
    "font.family": "sans-serif", "font.size": 11,
    "text.color": T["ink"], "axes.labelcolor": T["muted"],
    "xtick.color": T["muted"], "ytick.color": T["muted"],
})

fig, ax = plt.subplots(figsize=(9, 4.6))
colors = [T["accent"] if l == "Bug fixes" else T["teal"] for l in labels]
bars = ax.bar(labels, values, color=colors, width=0.62, zorder=3)
ax.bar_label(bars, labels=[f"{v}%" for v in values], padding=4, fontsize=11, fontweight="bold", color=T["ink"])
ax.set_ylim(0, 40)
ax.grid(axis="y", color=T["grid"], linewidth=0.8, zorder=0)
ax.spines[["top", "right", "left"]].set_visible(False)
ax.spines["bottom"].set_color(T["axis"])
ax.tick_params(axis="both", length=0)
ax.yaxis.set_major_formatter(lambda v, _: f"{v:.0f}%")
fig.text(0.01, 0.98, "AGENT WORK", color=T["accent"], fontsize=9, fontweight="bold", va="top")
fig.text(0.01, 0.90, "Bug fixes eat a third of every agent session", fontsize=18, fontweight="bold", family="serif", va="top")
fig.text(0.01, 0.01, "Illustrative data", color=T["faint"], fontsize=8)
fig.tight_layout(rect=[0, 0.04, 1, 0.84])
```

- `sns.set_theme(style="white")` first, then apply the same rcParams overrides.
- Barchart: `width=0.62`; horizontal: `barh` + sorted values.

---

## A note on dashboards

A dashboard is a page of charts, not a licence to break the rules. Same tokens, same title-as-finding pattern per card, at most one accent per card, one accent per screen if you can manage it. If the user asks for a "dashboard" and the data is a handful of numbers, build the HTML page with the templates side by side (one page, sections stacked at 920px) before reaching for a framework.
