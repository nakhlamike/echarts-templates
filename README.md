# ECharts Template Library

A curated collection of **40 chart templates** and **17 dashboard layouts** for [Apache ECharts](https://echarts.apache.org/). Each template is a self-contained JSON config with placeholder syntax — match it to your data shape, fill the placeholders, and render. No LLM or runtime inference needed.

## Install

```bash
# npm
npm install @workbuddy/echarts-templates

# or reference directly
git clone https://github.com/yourorg/echarts-templates.git
```

## What's Inside

```
echarts-templates/
├── templates/           # 40 chart templates by type
│   ├── line/            # Single trend, multi-metric, target line, cumulative area, annotations
│   ├── bar/             # Top-N, horizontal, grouped, stacked, budget vs actual, variance, target
│   ├── combo/           # Bar + line overlay, stacked bar + trend
│   ├── pie/             # Standard donut, donut with center metric, half-donut gauge
│   ├── waterfall/       # Revenue waterfall, P&L waterfall
│   ├── funnel/          # Sales pipeline, conversion funnel
│   ├── gauge/           # Target attainment, health score
│   ├── heatmap/         # Activity heatmap, correlation matrix
│   ├── treemap/         # Category breakdown
│   ├── scatter/         # Correlation plot, bubble chart
│   ├── table/           # Top performers, period comparison, multi-metric summary
│   ├── radar/           # Multi-dimension, competitor comparison
│   ├── metric/          # KPI card, sparkline, comparison, gauge ring, progress bar
│   └── specialty/       # Bullet chart, sankey diagram
├── dashboards/          # 17 pre-composed dashboard layouts
│   ├── financial/       # P&L overview, budget tracking, cash flow
│   ├── sales/           # Pipeline, rep performance, deal analysis
│   ├── marketing/       # Campaigns, SEO, channel attribution
│   ├── ecommerce/       # Store overview, customer analytics
│   ├── saas/            # MRR overview, churn analysis
│   ├── support/         # Ticket overview
│   ├── hr/              # Headcount overview
│   ├── operations/      # Inventory overview
│   └── project_management/  # Sprint overview
├── metrics/             # Metric catalog and mappings
│   ├── master_metrics.json              # 226 normalized business metrics
│   └── metric_to_template_mapping.json  # Which templates fit which metrics
├── databox_raw/         # 182 scraped Databox dashboard templates
│   ├── databox_templates.json           # Template names, categories, URLs
│   └── databox_templates_with_metrics.json  # Full templates with extracted metrics
├── scrape_output/       # Raw scrape artifacts
│   ├── collected_urls.json              # All discovered integration page URLs
│   ├── databox_scraped_templates.json   # Browser-scraped template data
│   ├── databox_templates.json           # Structured template list
│   ├── databox_templates_with_metrics.json  # Templates with metrics populated
│   ├── master_metrics.json              # Pre-dedup metric extraction
│   └── scrape_script.js                 # Scraping script used for extraction
├── utils/               # TypeScript utilities
│   ├── template_matcher.ts    # Score templates against a data profile
│   ├── data_transformer.ts    # Transform query rows per template instructions
│   └── echart_renderer.ts     # Merge template + data into a resolved ECharts option
├── schema.ts            # Full TypeScript interfaces
├── index.ts             # Package entry point
└── package.json
```

## Template Schema

Every template JSON follows the `ChartTemplate` interface:

| Field | Purpose |
|---|---|
| `id` | Unique identifier (e.g., `"single_metric_trend"`) |
| `name` | Human-readable name |
| `description` | What this chart shows |
| `category` | `financial`, `sales`, `marketing`, `ecommerce`, `saas`, `support`, `hr`, `operations`, `general` |
| `tags` | Searchable keywords |
| `dataShape` | Required/optional columns with roles (`temporal`, `quantitative`, `category`, `identifier`) |
| `layout` | Grid sizing (12-column system) |
| `chartType` | One of 22 ECharts-compatible types |
| `echartsOption` | Pre-styled ECharts config with `{{PLACEHOLDER}}` syntax |
| `dataMapping` | How to transform query results (`timeseries`, `topN`, `aggregate`, `pivot`, etc.) |
| `formatting` | Number format (`currency`, `percentage`, `compact`, `integer`) |
| `sqlTemplate` | Optional SQL query pattern |
| `validation` | Constraints (max data points, required axes, etc.) |

## Placeholders

Templates use `{{PLACEHOLDER}}` tokens that get replaced at render time:

| Placeholder | Replaced With |
|---|---|
| `{{X_DATA}}` | Array of x-axis values |
| `{{Y_DATA}}` | Array of y-axis values |
| `{{SERIES_DATA_N}}` | Data for series N (multi-series charts) |
| `{{TEMPORAL_COL}}` | Name of the date/time column |
| `{{QUANTITATIVE_COL}}` | Name of the numeric column |
| `{{CATEGORY_COL}}` | Name of the category column |
| `{{TARGET_VALUE}}` | Target/goal reference value |
| `{{VALUE_FORMATTER}}` | Formatting function for values |
| `{{TABLE}}` | Source table name (in SQL templates) |

## Usage

### Direct JSON Import

```typescript
import singleMetricTrend from "@workbuddy/echarts-templates/templates/line/single_metric_trend.json";

// Fill placeholders with your data
const option = JSON.parse(
  JSON.stringify(singleMetricTrend.echartsOption)
    .replace('"{{X_DATA}}"', JSON.stringify(["Jan", "Feb", "Mar", "Apr"]))
    .replace('"{{Y_DATA}}"', JSON.stringify([1200, 1350, 1100, 1500]))
);

// Pass to ECharts
chart.setOption(option);
```

### With the Utilities

```typescript
import { matchTemplates } from "@workbuddy/echarts-templates/utils/template_matcher";
import { transformData } from "@workbuddy/echarts-templates/utils/data_transformer";
import { renderChart } from "@workbuddy/echarts-templates/utils/echart_renderer";

// 1. Describe your data shape
const profile = {
  columns: [
    { name: "month", role: "temporal", dataType: "date", cardinality: 12 },
    { name: "revenue", role: "quantitative", dataType: "number", cardinality: 12, isCurrency: true },
  ],
  rowCount: 12,
  category: "financial",
};

// 2. Find matching templates
const matches = matchTemplates(profile, allTemplates, { category: "financial" });

// 3. Transform raw rows
const transformed = transformData(queryRows, matches[0].template, {
  "{{TEMPORAL_COL}}": "month",
  "{{QUANTITATIVE_COL}}": "revenue",
});

// 4. Render ECharts option
const echartsOption = renderChart(matches[0].template, transformed);
```

### Dashboard Layouts

Dashboard templates define widget positions on a 12-column grid:

```typescript
import plOverview from "@workbuddy/echarts-templates/dashboards/financial/pl_overview.json";

// Each widget references a chart template by ID
for (const widget of plOverview.layout.widgets) {
  console.log(widget.templateId, `at (${widget.x}, ${widget.y}) size ${widget.w}×${widget.h}`);
}
```

## Theming

All templates reference CSS custom properties — define them in your app's CSS:

```css
:root {
  --chart-1: oklch(65% 0.2 250);
  --chart-2: oklch(70% 0.18 150);
  --chart-3: oklch(72% 0.16 30);
  --chart-4: oklch(60% 0.22 300);
  --chart-5: oklch(68% 0.14 200);
  --chart-6: oklch(75% 0.12 80);
  --chart-7: oklch(62% 0.20 340);
  --chart-8: oklch(70% 0.10 120);

  --border: oklch(88% 0 0);
  --muted-foreground: oklch(55% 0 0);
  --popover: oklch(100% 0 0);
  --popover-foreground: oklch(15% 0 0);
  --foreground: oklch(10% 0 0);
}
```

## Chart Type Coverage

| Category | Templates | Types |
|---|---|---|
| Line / Area | 5 | Single trend, multi-metric, target line, cumulative area, annotated trend |
| Bar | 7 | Top-N, horizontal, grouped, stacked, budget vs actual, variance, target overlay |
| Combo | 2 | Bar + line, stacked bar + trend |
| Pie / Donut | 3 | Standard donut, center metric donut, half-donut gauge |
| Waterfall | 2 | Revenue breakdown, P&L flow |
| Funnel | 2 | Sales pipeline, conversion funnel |
| Gauge | 2 | Target attainment, health score |
| Heatmap | 2 | Activity grid, correlation matrix |
| Treemap | 1 | Hierarchical category breakdown |
| Scatter | 2 | Correlation plot, bubble chart |
| Table | 3 | Top performers, period comparison, multi-metric summary |
| Radar | 2 | Multi-dimension, competitor comparison |
| Metric / KPI | 5 | Single value, sparkline, comparison, gauge ring, progress bar |
| Specialty | 2 | Bullet chart, sankey diagram |

## Metrics Catalog

`metrics/master_metrics.json` contains **226 normalized business metrics** with:
- Unique ID and canonical name
- Data type flags (`isCurrency`, `isPercentage`, `isTimeSeries`)
- Suggested chart types
- Business categories

`metrics/metric_to_template_mapping.json` maps each metric to its best-fit templates:
```json
{
  "metric": "Revenue",
  "primaryTemplate": "single_metric_trend",
  "secondaryTemplates": ["single_metric", "metric_with_sparkline", "revenue_waterfall"],
  "dashboardPosition": "hero"
}
```

## Data Sources

The template catalog was derived from scraping **182 unique dashboard templates** across [Databox's public catalog](https://databox.com/dashboard-examples), covering 8 categories:

| Category | Templates |
|---|---|
| Marketing | 109 |
| Sales | 22 |
| Financial | 20 |
| SaaS | 9 |
| Ecommerce | 8 |
| Software Development | 6 |
| Customer Support | 6 |
| Project Management | 2 |

Raw scrape data is preserved in `databox_raw/` and `scrape_output/` for reproducibility and for indexing additional template sources in the future.

## License

MIT
