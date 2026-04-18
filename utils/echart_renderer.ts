/**
 * EChart Renderer
 *
 * Takes a chart template + transformed data and produces a
 * fully-resolved ECharts option object ready for rendering.
 */

import type { ChartTemplate } from "../schema";
import type { TransformResult } from "./data_transformer";
import { formatValue } from "./data_transformer";

export interface RenderOptions {
  /** Theme CSS variables resolved to actual values */
  theme?: Record<string, string>;
  /** Override width/height */
  width?: number;
  height?: number;
  /** Locale for number formatting */
  locale?: string;
  /** Currency symbol override */
  currencySymbol?: string;
}

/**
 * Renders a complete ECharts option from template + data.
 *
 * @param template  The chart template definition
 * @param data      Transformed data from data_transformer
 * @param options   Rendering overrides
 * @returns         A fully-resolved ECharts option object
 */
export function renderChart(
  template: ChartTemplate,
  data: TransformResult,
  options?: RenderOptions
): Record<string, any> {
  // Deep clone the template option to avoid mutation
  const opt = JSON.parse(JSON.stringify(template.echartsOption));

  // Skip ECharts rendering for component-based types
  if (opt._componentType) {
    return renderComponent(opt, data, template, options);
  }

  // Resolve CSS variables if theme provided
  if (options?.theme) {
    resolveVars(opt, options.theme);
  }

  // Inject data based on chart type
  switch (template.chartType) {
    case "line":
    case "area":
    case "sparkline":
      injectLineData(opt, data, template);
      break;
    case "bar":
    case "horizontal_bar":
    case "grouped_bar":
    case "stacked_bar":
      injectBarData(opt, data, template);
      break;
    case "pie":
    case "donut":
      injectPieData(opt, data);
      break;
    case "funnel":
      injectFunnelData(opt, data);
      break;
    case "waterfall":
      injectWaterfallData(opt, data);
      break;
    case "gauge":
      injectGaugeData(opt, data);
      break;
    case "scatter":
      injectScatterData(opt, data);
      break;
    case "heatmap":
      injectHeatmapData(opt, data);
      break;
    case "treemap":
      injectTreemapData(opt, data);
      break;
    case "radar":
      injectRadarData(opt, data);
      break;
    case "combo_bar_line":
      injectComboData(opt, data, template);
      break;
    case "sankey":
      injectSankeyData(opt, data);
      break;
  }

  // Apply value formatters
  applyFormatters(opt, template);

  return opt;
}

// ─── Component Rendering (metric cards, tables) ────────────────

function renderComponent(
  opt: Record<string, any>,
  data: TransformResult,
  template: ChartTemplate,
  options?: RenderOptions
): Record<string, any> {
  const resolved = { ...opt };

  if (opt._componentType === "metric_card") {
    resolved.value = data.value ?? 0;
    resolved.previousValue = data.previousValue;

    if (data.previousValue != null && data.previousValue !== 0) {
      const change = ((resolved.value - data.previousValue) / data.previousValue) * 100;
      resolved.trend = {
        direction: change >= 0 ? "up" : "down",
        percentage: Math.abs(change).toFixed(1),
        isPositiveGood: opt.trend?.isPositiveGood ?? true,
      };
    }

    resolved.formattedValue = formatValue(resolved.value, {
      ...template.formatting,
      currencySymbol: options?.currencySymbol ?? template.formatting.currencySymbol,
    });
  }

  if (opt._componentType === "data_table") {
    resolved.rows = data.tableData ?? [];
  }

  return resolved;
}

// ─── Data Injection Helpers ────────────────────────────────────

function injectLineData(
  opt: Record<string, any>,
  data: TransformResult,
  template: ChartTemplate
): void {
  if (opt.xAxis) {
    opt.xAxis.data = data.xData;
  }

  if (data.seriesData) {
    opt.series = data.seriesData.map((s, i) => ({
      ...(opt.series?.[0] ?? {}),
      name: s.name,
      data: s.data,
      type: "line",
      itemStyle: { color: `var(--chart-${(i % 8) + 1})` },
    }));
    opt.legend = {
      ...opt.legend,
      data: data.seriesData.map((s) => s.name),
    };
  } else if (opt.series?.[0]) {
    opt.series[0].data = data.yData;
  }
}

function injectBarData(
  opt: Record<string, any>,
  data: TransformResult,
  template: ChartTemplate
): void {
  const isHorizontal = template.chartType === "horizontal_bar";

  if (isHorizontal) {
    if (opt.yAxis) opt.yAxis.data = data.xData;
    if (opt.series?.[0]) opt.series[0].data = data.yData;
  } else {
    if (opt.xAxis) opt.xAxis.data = data.xData;

    if (data.seriesData) {
      opt.series = data.seriesData.map((s, i) => ({
        ...(opt.series?.[0] ?? {}),
        name: s.name,
        data: s.data,
        type: "bar",
        itemStyle: { color: `var(--chart-${(i % 8) + 1})` },
      }));
      opt.legend = {
        ...opt.legend,
        data: data.seriesData.map((s) => s.name),
      };
    } else if (opt.series?.[0]) {
      opt.series[0].data = data.yData;
    }
  }
}

function injectPieData(opt: Record<string, any>, data: TransformResult): void {
  if (opt.series?.[0] && data.pieData) {
    opt.series[0].data = data.pieData;
  }
}

function injectFunnelData(opt: Record<string, any>, data: TransformResult): void {
  if (opt.series?.[0] && data.funnelData) {
    opt.series[0].data = data.funnelData;
  }
}

function injectWaterfallData(opt: Record<string, any>, data: TransformResult): void {
  if (!data.waterfallData) return;

  const { base, value, labels } = data.waterfallData;

  if (opt.xAxis) opt.xAxis.data = labels;

  if (opt.series?.length >= 2) {
    opt.series[0].data = base; // transparent base
    opt.series[1].data = value; // visible bars
  }
}

function injectGaugeData(opt: Record<string, any>, data: TransformResult): void {
  if (opt.series?.[0] && data.value != null) {
    opt.series[0].data = [{ value: data.value }];
  }
}

function injectScatterData(opt: Record<string, any>, data: TransformResult): void {
  if (opt.series?.[0] && data.scatterData) {
    opt.series[0].data = data.scatterData;
  }
}

function injectHeatmapData(opt: Record<string, any>, data: TransformResult): void {
  if (opt.series?.[0] && data.heatmapData) {
    opt.series[0].data = data.heatmapData;
  }
}

function injectTreemapData(opt: Record<string, any>, data: TransformResult): void {
  if (opt.series?.[0] && data.pieData) {
    opt.series[0].data = data.pieData.map((d) => ({
      name: d.name,
      value: d.value,
    }));
  }
}

function injectRadarData(opt: Record<string, any>, data: TransformResult): void {
  if (data.radarIndicators && opt.radar) {
    opt.radar.indicator = data.radarIndicators;
  }
  if (data.radarData && opt.series?.[0]) {
    opt.series[0].data = data.radarData.map((d, i) => ({
      value: d,
      name: `Series ${i + 1}`,
    }));
  }
}

function injectComboData(
  opt: Record<string, any>,
  data: TransformResult,
  template: ChartTemplate
): void {
  if (opt.xAxis) {
    const xAxis = Array.isArray(opt.xAxis) ? opt.xAxis[0] : opt.xAxis;
    xAxis.data = data.xData;
  }

  if (data.seriesData && opt.series) {
    for (let i = 0; i < Math.min(data.seriesData.length, opt.series.length); i++) {
      opt.series[i].data = data.seriesData[i].data;
      opt.series[i].name = data.seriesData[i].name;
    }
  }
}

function injectSankeyData(opt: Record<string, any>, data: TransformResult): void {
  if (opt.series?.[0]) {
    if (data.sankeyNodes) opt.series[0].data = data.sankeyNodes;
    if (data.sankeyLinks) opt.series[0].links = data.sankeyLinks;
  }
}

// ─── CSS Variable Resolution ───────────────────────────────────

function resolveVars(obj: any, theme: Record<string, string>): void {
  if (obj == null) return;

  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      if (typeof obj[i] === "string" && obj[i].startsWith("var(--")) {
        const varName = obj[i].match(/var\(--([^)]+)\)/)?.[1];
        if (varName && theme[`--${varName}`]) {
          obj[i] = theme[`--${varName}`];
        }
      } else if (typeof obj[i] === "object") {
        resolveVars(obj[i], theme);
      }
    }
    return;
  }

  if (typeof obj === "object") {
    for (const key of Object.keys(obj)) {
      if (typeof obj[key] === "string" && obj[key].startsWith("var(--")) {
        const varName = obj[key].match(/var\(--([^)]+)\)/)?.[1];
        if (varName && theme[`--${varName}`]) {
          obj[key] = theme[`--${varName}`];
        }
      } else if (typeof obj[key] === "object") {
        resolveVars(obj[key], theme);
      }
    }
  }
}

// ─── Formatter Application ─────────────────────────────────────

function applyFormatters(
  opt: Record<string, any>,
  template: ChartTemplate
): void {
  // Apply compact number formatting to y-axis labels
  if (template.formatting.valueFormat === "compact" || template.formatting.valueFormat === "currency") {
    const yAxis = Array.isArray(opt.yAxis) ? opt.yAxis[0] : opt.yAxis;
    if (yAxis?.axisLabel) {
      yAxis.axisLabel.formatter = (value: number) =>
        formatValue(value, template.formatting);
    }
  }
}
