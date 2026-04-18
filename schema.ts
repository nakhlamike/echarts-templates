/**
 * WorkBuddy Chart Template Schema
 *
 * Defines the structure for all chart templates used by the
 * deterministic dashboard rendering engine. No LLM at runtime —
 * templates are matched to data profiles and rendered directly.
 */

// ─── Column Roles ──────────────────────────────────────────────
export type ColumnRole = "category" | "temporal" | "quantitative" | "identifier";

// ─── Chart Types ───────────────────────────────────────────────
export type ChartType =
  | "line"
  | "bar"
  | "horizontal_bar"
  | "pie"
  | "donut"
  | "scatter"
  | "area"
  | "stacked_bar"
  | "stacked_area"
  | "grouped_bar"
  | "waterfall"
  | "funnel"
  | "gauge"
  | "heatmap"
  | "treemap"
  | "radar"
  | "metric"
  | "table"
  | "bullet"
  | "sparkline"
  | "combo_bar_line"
  | "sankey"
  | "box_plot";

// ─── Template Categories ───────────────────────────────────────
export type TemplateCategory =
  | "financial"
  | "sales"
  | "marketing"
  | "operations"
  | "hr"
  | "ecommerce"
  | "saas"
  | "support"
  | "general";

// ─── Value Formats ─────────────────────────────────────────────
export type ValueFormat =
  | "number"
  | "currency"
  | "percentage"
  | "compact"
  | "integer"
  | "duration"
  | "decimal";

// ─── Data Mapping Types ────────────────────────────────────────
export type DataMappingType =
  | "direct"
  | "aggregate"
  | "pivot"
  | "topN"
  | "timeseries"
  | "waterfall"
  | "funnel_stages";

export type SortOrder =
  | "value_desc"
  | "value_asc"
  | "label_asc"
  | "natural_order";

export type AggregationType = "sum" | "avg" | "count" | "min" | "max";

// ─── Interfaces ────────────────────────────────────────────────

export interface ColumnConstraint {
  minCardinality?: number;
  maxCardinality?: number;
  dataTypes?: string[];
}

export interface RequiredColumn {
  role: ColumnRole;
  description: string;
  constraints?: ColumnConstraint;
}

export interface OptionalColumn {
  role: string;
  description: string;
}

export interface DataShape {
  requiredColumns: RequiredColumn[];
  optionalColumns?: OptionalColumn[];
  minRows?: number;
  maxRows?: number;
}

export interface Layout {
  minWidth: number;
  minHeight: number;
  preferredWidth: number;
  preferredHeight: number;
}

export interface DataMapping {
  type: DataMappingType;
  xField?: string;
  yField?: string;
  seriesField?: string;
  sortBy?: SortOrder;
  limit?: number;
  aggregation?: AggregationType;
  otherBucket?: boolean;
  otherBucketLabel?: string;
}

export interface Formatting {
  valueFormat: ValueFormat;
  currencySymbol?: string;
  decimalPlaces?: number;
  compactThreshold?: number;
}

export interface Validation {
  maxDataPoints?: number;
  requiresTemporalAxis?: boolean;
  maxSeriesCount?: number;
  requiresPositiveValues?: boolean;
}

export interface ChartTemplate {
  // Identity
  id: string;
  name: string;
  description: string;

  // Classification
  category: TemplateCategory;
  tags: string[];
  industries: string[];

  // Data shape requirements
  dataShape: DataShape;

  // Layout
  layout: Layout;

  // Chart configuration
  chartType: ChartType;

  // ECharts option (with {{PLACEHOLDER}} syntax for dynamic values)
  echartsOption: Record<string, any>;

  // Data transformation instructions
  dataMapping: DataMapping;

  // Number formatting
  formatting: Formatting;

  // SQL template (optional)
  sqlTemplate?: string;

  // Validation rules
  validation?: Validation;
}

// ─── Dashboard Layout ──────────────────────────────────────────

export interface DashboardWidget {
  templateId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  overrides?: Partial<Pick<ChartTemplate, "formatting" | "dataMapping">>;
}

export interface DashboardTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  layout: {
    columns: number;
    widgets: DashboardWidget[];
  };
}

// ─── Metric Mapping ────────────────────────────────────────────

export type DashboardPosition = "hero" | "primary" | "secondary" | "detail";

export interface MetricTemplateMapping {
  metric: string;
  primaryTemplate: string;
  secondaryTemplates: string[];
  dashboardPosition: DashboardPosition;
}

// ─── Master Metric ─────────────────────────────────────────────

export interface MasterMetric {
  id: string;
  name: string;
  aliases: string[];
  dataType: "quantitative";
  isCurrency: boolean;
  isPercentage: boolean;
  isTimeSeries: boolean;
  commonChartTypes: ChartType[];
  categories: string[];
}

// ─── Base ECharts Styles ───────────────────────────────────────

export const BASE_STYLES = {
  grid: {
    left: "3%",
    right: "4%",
    bottom: "12%",
    top: "15%",
    containLabel: true,
  },
  tooltip: {
    trigger: "axis" as const,
    backgroundColor: "var(--popover)",
    borderColor: "var(--border)",
    borderWidth: 1,
    textStyle: {
      fontSize: 13,
      color: "var(--popover-foreground)",
    },
    confine: true,
  },
  xAxisCategory: {
    type: "category" as const,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: {
      interval: "auto" as const,
      rotate: 0,
      fontSize: 11,
      color: "var(--muted-foreground)",
      overflow: "truncate" as const,
      width: 80,
    },
    splitLine: { show: false },
  },
  yAxisValue: {
    type: "value" as const,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: {
      fontSize: 11,
      color: "var(--muted-foreground)",
      formatter: "{value}",
    },
    splitLine: {
      lineStyle: {
        type: "dashed" as const,
        color: "var(--border)",
        opacity: 0.5,
      },
    },
  },
  legend: {
    type: "scroll" as const,
    bottom: 0,
    textStyle: {
      fontSize: 11,
      color: "var(--muted-foreground)",
    },
    itemWidth: 12,
    itemHeight: 12,
    itemGap: 16,
  },
  color: [
    "var(--chart-1)",
    "var(--chart-2)",
    "var(--chart-3)",
    "var(--chart-4)",
    "var(--chart-5)",
    "var(--chart-6)",
    "var(--chart-7)",
    "var(--chart-8)",
  ],
  animation: true,
  animationDuration: 500,
  animationEasing: "cubicOut",
} as const;
