/**
 * Data Transformer
 *
 * Transforms raw query results into the shape expected by each
 * chart template's echartsOption, following the template's
 * dataMapping instructions.
 */

import type { ChartTemplate, DataMapping } from "../schema";

export type Row = Record<string, any>;

export interface TransformResult {
  /** Data ready to be merged into the ECharts option */
  xData?: any[];
  yData?: any[];
  seriesData?: { name: string; data: any[] }[];
  pieData?: { name: string; value: number }[];
  funnelData?: { name: string; value: number }[];
  waterfallData?: { base: number[]; value: number[]; labels: string[] };
  heatmapData?: [number, number, number][];
  tableData?: Row[];
  scatterData?: [number, number][] | [number, number, number][];
  radarIndicators?: { name: string; max: number }[];
  radarData?: number[][];
  sankeyNodes?: { name: string }[];
  sankeyLinks?: { source: string; target: string; value: number }[];
  /** Single aggregate value (for metric cards) */
  value?: number;
  previousValue?: number;
}

// ─── Main Transform ────────────────────────────────────────────

export function transformData(
  rows: Row[],
  template: ChartTemplate,
  columnMap: Record<string, string>
): TransformResult {
  const { dataMapping } = template;

  switch (dataMapping.type) {
    case "timeseries":
      return transformTimeseries(rows, dataMapping, columnMap);
    case "topN":
      return transformTopN(rows, dataMapping, columnMap);
    case "aggregate":
      return transformAggregate(rows, dataMapping, columnMap);
    case "direct":
      return transformDirect(rows, dataMapping, columnMap);
    case "pivot":
      return transformPivot(rows, dataMapping, columnMap);
    case "waterfall":
      return transformWaterfall(rows, dataMapping, columnMap);
    case "funnel_stages":
      return transformFunnel(rows, dataMapping, columnMap);
    default:
      return transformDirect(rows, dataMapping, columnMap);
  }
}

// ─── Timeseries ────────────────────────────────────────────────

function transformTimeseries(
  rows: Row[],
  mapping: DataMapping,
  columnMap: Record<string, string>
): TransformResult {
  const xCol = columnMap[mapping.xField ?? "{{TEMPORAL_COL}}"];
  const yCol = columnMap[mapping.yField ?? "{{QUANTITATIVE_COL}}"];
  const seriesCol = mapping.seriesField
    ? columnMap[mapping.seriesField]
    : undefined;

  const sorted = [...rows].sort((a, b) => {
    const aVal = new Date(a[xCol]).getTime();
    const bVal = new Date(b[xCol]).getTime();
    return aVal - bVal;
  });

  if (seriesCol) {
    const seriesMap = new Map<string, { x: any[]; y: any[] }>();
    for (const row of sorted) {
      const key = String(row[seriesCol]);
      if (!seriesMap.has(key)) seriesMap.set(key, { x: [], y: [] });
      const s = seriesMap.get(key)!;
      s.x.push(row[xCol]);
      s.y.push(row[yCol]);
    }

    const xLabels = [...new Set(sorted.map((r) => r[xCol]))];
    const seriesData = [...seriesMap.entries()].map(([name, { y }]) => ({
      name,
      data: y,
    }));

    return { xData: xLabels, seriesData };
  }

  return {
    xData: sorted.map((r) => r[xCol]),
    yData: sorted.map((r) => r[yCol]),
  };
}

// ─── Top N ─────────────────────────────────────────────────────

function transformTopN(
  rows: Row[],
  mapping: DataMapping,
  columnMap: Record<string, string>
): TransformResult {
  const xCol = columnMap[mapping.xField ?? "{{CATEGORY_COL}}"];
  const yCol = columnMap[mapping.yField ?? "{{QUANTITATIVE_COL}}"];
  const limit = mapping.limit ?? 10;

  // Aggregate by category
  const agg = new Map<string, number>();
  for (const row of rows) {
    const key = String(row[xCol]);
    const val = Number(row[yCol]) || 0;
    agg.set(key, (agg.get(key) ?? 0) + val);
  }

  // Sort
  let entries = [...agg.entries()];
  if (mapping.sortBy === "value_desc") {
    entries.sort((a, b) => b[1] - a[1]);
  } else if (mapping.sortBy === "value_asc") {
    entries.sort((a, b) => a[1] - b[1]);
  } else if (mapping.sortBy === "label_asc") {
    entries.sort((a, b) => a[0].localeCompare(b[0]));
  }

  // Apply limit and other bucket
  if (entries.length > limit) {
    const top = entries.slice(0, limit);
    if (mapping.otherBucket) {
      const otherSum = entries.slice(limit).reduce((s, [, v]) => s + v, 0);
      top.push([mapping.otherBucketLabel ?? "Other", otherSum]);
    }
    entries = top;
  }

  return {
    xData: entries.map(([k]) => k),
    yData: entries.map(([, v]) => v),
    pieData: entries.map(([name, value]) => ({ name, value })),
  };
}

// ─── Aggregate ─────────────────────────────────────────────────

function transformAggregate(
  rows: Row[],
  mapping: DataMapping,
  columnMap: Record<string, string>
): TransformResult {
  const yCol = columnMap[mapping.yField ?? "{{QUANTITATIVE_COL}}"];
  const values = rows.map((r) => Number(r[yCol]) || 0);

  let value: number;
  switch (mapping.aggregation) {
    case "sum":
      value = values.reduce((a, b) => a + b, 0);
      break;
    case "avg":
      value = values.reduce((a, b) => a + b, 0) / values.length;
      break;
    case "count":
      value = values.length;
      break;
    case "min":
      value = Math.min(...values);
      break;
    case "max":
      value = Math.max(...values);
      break;
    default:
      value = values.reduce((a, b) => a + b, 0);
  }

  return { value };
}

// ─── Direct ────────────────────────────────────────────────────

function transformDirect(
  rows: Row[],
  mapping: DataMapping,
  columnMap: Record<string, string>
): TransformResult {
  const xCol = mapping.xField ? columnMap[mapping.xField] : undefined;
  const yCol = mapping.yField ? columnMap[mapping.yField] : undefined;

  return {
    xData: xCol ? rows.map((r) => r[xCol]) : undefined,
    yData: yCol ? rows.map((r) => r[yCol]) : undefined,
    tableData: rows,
  };
}

// ─── Pivot ─────────────────────────────────────────────────────

function transformPivot(
  rows: Row[],
  mapping: DataMapping,
  columnMap: Record<string, string>
): TransformResult {
  const xCol = columnMap[mapping.xField ?? "{{TEMPORAL_COL}}"];
  const yCol = columnMap[mapping.yField ?? "{{QUANTITATIVE_COL}}"];
  const seriesCol = columnMap[mapping.seriesField ?? "{{SERIES_COL}}"];

  const xLabels = [...new Set(rows.map((r) => r[xCol]))];
  const seriesNames = [...new Set(rows.map((r) => String(r[seriesCol])))];

  const lookup = new Map<string, number>();
  for (const row of rows) {
    const key = `${row[xCol]}::${row[seriesCol]}`;
    lookup.set(key, Number(row[yCol]) || 0);
  }

  const seriesData = seriesNames.map((name) => ({
    name,
    data: xLabels.map((x) => lookup.get(`${x}::${name}`) ?? 0),
  }));

  return { xData: xLabels, seriesData };
}

// ─── Waterfall ─────────────────────────────────────────────────

function transformWaterfall(
  rows: Row[],
  mapping: DataMapping,
  columnMap: Record<string, string>
): TransformResult {
  const xCol = columnMap[mapping.xField ?? "{{CATEGORY_COL}}"];
  const yCol = columnMap[mapping.yField ?? "{{QUANTITATIVE_COL}}"];

  const labels = rows.map((r) => String(r[xCol]));
  const values = rows.map((r) => Number(r[yCol]) || 0);

  const base: number[] = [];
  const display: number[] = [];
  let running = 0;

  for (const val of values) {
    if (val >= 0) {
      base.push(running);
      display.push(val);
      running += val;
    } else {
      running += val;
      base.push(running);
      display.push(Math.abs(val));
    }
  }

  return { waterfallData: { base, value: display, labels } };
}

// ─── Funnel ────────────────────────────────────────────────────

function transformFunnel(
  rows: Row[],
  mapping: DataMapping,
  columnMap: Record<string, string>
): TransformResult {
  const xCol = columnMap[mapping.xField ?? "{{CATEGORY_COL}}"];
  const yCol = columnMap[mapping.yField ?? "{{QUANTITATIVE_COL}}"];

  const data = rows.map((r) => ({
    name: String(r[xCol]),
    value: Number(r[yCol]) || 0,
  }));

  // Sort descending for funnel
  data.sort((a, b) => b.value - a.value);

  return { funnelData: data };
}

// ─── Format Helpers ────────────────────────────────────────────

export function formatValue(
  value: number,
  format: ChartTemplate["formatting"]
): string {
  const { valueFormat, currencySymbol, decimalPlaces, compactThreshold } = format;

  if (valueFormat === "compact" && compactThreshold && value >= compactThreshold) {
    return compactNumber(value, currencySymbol);
  }

  switch (valueFormat) {
    case "currency":
      return `${currencySymbol ?? "$"}${value.toLocaleString(undefined, {
        minimumFractionDigits: decimalPlaces ?? 0,
        maximumFractionDigits: decimalPlaces ?? 0,
      })}`;
    case "percentage":
      return `${value.toFixed(decimalPlaces ?? 1)}%`;
    case "integer":
      return Math.round(value).toLocaleString();
    case "number":
      return value.toLocaleString(undefined, {
        minimumFractionDigits: decimalPlaces ?? 0,
        maximumFractionDigits: decimalPlaces ?? 2,
      });
    case "compact":
      return compactNumber(value);
    default:
      return String(value);
  }
}

function compactNumber(value: number, prefix = ""): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e9) return `${sign}${prefix}${(abs / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${sign}${prefix}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${prefix}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${prefix}${abs.toFixed(0)}`;
}
