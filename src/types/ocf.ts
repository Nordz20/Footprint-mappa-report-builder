import { z } from "zod";

export const OcfRowSchema = z.object({
  entity: z.string().min(1),
  total_emissions: z.coerce.number(),
  total_scope_1: z.coerce.number(),
  total_scope_2: z.coerce.number(),
  total_scope_3: z.coerce.number(),
}).passthrough();

export type OcfRow = z.infer<typeof OcfRowSchema>;

export interface OcfRawData extends OcfRow {
  [key: string]: unknown;
}

export interface PreviousYearData {
  totalCompanyEmissions: number;
  emissionsByScope: { scope1: number; scope2: number; scope3: number };
  scope1Breakdown?: Array<{ category: string; amount: number }>;
  scope2Breakdown?: Array<{ category: string; amount: number }>;
  scope3Breakdown?: Array<{ category: string; amount: number }>;
}

export interface OcfAggregatedResults {
  totalCompanyEmissions: number;
  emissionsByScope: {
    scope1: number;
    scope2: number;
    scope3: number;
  };
  scope1Breakdown: Array<{ category: string; amount: number }>;
  scope2Breakdown: Array<{ category: string; amount: number }>;
  scope3Breakdown: Array<{ category: string; amount: number }>;
  breakdownByEntity: Array<{ entity: string; total: number }>;
  largestCategories: Array<{ category: string; amount: number }>;
  reportYear?: number;
  previousYear?: PreviousYearData;
  revenue?: number;
  currency?: string;
  employees?: number;
}

export interface ReportModel {
  metadata: { year: number; generatedAt: string };
  data: OcfAggregatedResults;
  aiInsights?: {
    executiveSummary: string;
    comparativeAnalysis: string;
    conclusions: string;
    recommendations: string;
  };
}