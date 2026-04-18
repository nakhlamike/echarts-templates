/**
 * Template Matcher
 *
 * Matches a data profile (column types, cardinality, row count)
 * to the best-fitting chart template(s) from the template library.
 */

import type {
  ChartTemplate,
  ColumnRole,
  ChartType,
  DataShape,
  TemplateCategory,
} from "../schema";

// ─── Data Profile (input to the matcher) ───────────────────────

export interface ColumnProfile {
  name: string;
  role: ColumnRole;
  dataType: "string" | "number" | "date" | "datetime" | "boolean";
  cardinality: number; // distinct value count
  nullRate: number; // 0–1
  sample: any[];
  isCurrency?: boolean;
  isPercentage?: boolean;
}

export interface DataProfile {
  columns: ColumnProfile[];
  rowCount: number;
  category?: TemplateCategory;
  metricName?: string; // if known, used to look up metric→template mapping
}

export interface MatchResult {
  template: ChartTemplate;
  score: number; // 0–100
  reasons: string[];
  warnings: string[];
}

// ─── Matcher ───────────────────────────────────────────────────

export function matchTemplates(
  profile: DataProfile,
  templates: ChartTemplate[],
  options?: {
    maxResults?: number;
    preferredChartTypes?: ChartType[];
    excludeChartTypes?: ChartType[];
    category?: TemplateCategory;
  }
): MatchResult[] {
  const maxResults = options?.maxResults ?? 5;
  const results: MatchResult[] = [];

  for (const template of templates) {
    // Filter by excluded chart types
    if (options?.excludeChartTypes?.includes(template.chartType)) continue;

    const result = scoreTemplate(profile, template, options);
    if (result.score > 0) {
      results.push(result);
    }
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  // Boost preferred chart types
  if (options?.preferredChartTypes) {
    for (const result of results) {
      if (options.preferredChartTypes.includes(result.template.chartType)) {
        result.score = Math.min(100, result.score + 10);
      }
    }
    results.sort((a, b) => b.score - a.score);
  }

  return results.slice(0, maxResults);
}

function scoreTemplate(
  profile: DataProfile,
  template: ChartTemplate,
  options?: { category?: TemplateCategory }
): MatchResult {
  let score = 0;
  const reasons: string[] = [];
  const warnings: string[] = [];

  const { dataShape } = template;

  // 1. Check required columns are satisfiable
  let allRequired = true;
  for (const req of dataShape.requiredColumns) {
    const matching = profile.columns.filter((c) => c.role === req.role);
    if (matching.length === 0) {
      allRequired = false;
      break;
    }

    // Check constraints
    if (req.constraints) {
      const col = matching[0];
      if (
        req.constraints.minCardinality &&
        col.cardinality < req.constraints.minCardinality
      ) {
        allRequired = false;
        break;
      }
      if (
        req.constraints.maxCardinality &&
        col.cardinality > req.constraints.maxCardinality
      ) {
        warnings.push(
          `Column ${col.name} has ${col.cardinality} distinct values, max recommended is ${req.constraints.maxCardinality}`
        );
      }
      if (
        req.constraints.dataTypes &&
        !req.constraints.dataTypes.includes(col.dataType)
      ) {
        allRequired = false;
        break;
      }
    }
  }

  if (!allRequired) {
    return { template, score: 0, reasons: ["Missing required columns"], warnings };
  }

  score += 40;
  reasons.push("All required columns present");

  // 2. Row count check
  if (dataShape.minRows && profile.rowCount < dataShape.minRows) {
    score -= 20;
    warnings.push(`Only ${profile.rowCount} rows, template expects at least ${dataShape.minRows}`);
  }
  if (dataShape.maxRows && profile.rowCount > dataShape.maxRows) {
    score -= 10;
    warnings.push(`${profile.rowCount} rows exceeds recommended max of ${dataShape.maxRows}`);
  } else {
    score += 10;
    reasons.push("Row count within range");
  }

  // 3. Category match
  if (options?.category && template.category === options.category) {
    score += 15;
    reasons.push(`Category match: ${template.category}`);
  } else if (template.category === "general") {
    score += 5;
    reasons.push("General-purpose template");
  }

  // 4. Industry match
  if (template.industries.includes("all")) {
    score += 5;
  }

  // 5. Optional columns bonus
  if (dataShape.optionalColumns) {
    const optionalMatches = dataShape.optionalColumns.filter((opt) =>
      profile.columns.some((c) => c.role === opt.role)
    );
    if (optionalMatches.length > 0) {
      score += optionalMatches.length * 5;
      reasons.push(`${optionalMatches.length} optional columns available`);
    }
  }

  // 6. Data type affinity
  const hasCurrency = profile.columns.some((c) => c.isCurrency);
  const hasPercentage = profile.columns.some((c) => c.isPercentage);

  if (hasCurrency && template.formatting.valueFormat === "currency") {
    score += 10;
    reasons.push("Currency format match");
  }
  if (hasPercentage && template.formatting.valueFormat === "percentage") {
    score += 10;
    reasons.push("Percentage format match");
  }

  // 7. Temporal axis match
  const hasTemporal = profile.columns.some((c) => c.role === "temporal");
  if (template.validation?.requiresTemporalAxis && hasTemporal) {
    score += 10;
    reasons.push("Temporal axis available");
  } else if (template.validation?.requiresTemporalAxis && !hasTemporal) {
    return { template, score: 0, reasons: ["Requires temporal axis"], warnings };
  }

  // Clamp score
  score = Math.max(0, Math.min(100, score));

  return { template, score, reasons, warnings };
}

// ─── Convenience: best single template ─────────────────────────

export function bestTemplate(
  profile: DataProfile,
  templates: ChartTemplate[],
  options?: Parameters<typeof matchTemplates>[2]
): ChartTemplate | null {
  const results = matchTemplates(profile, templates, options);
  return results.length > 0 ? results[0].template : null;
}
