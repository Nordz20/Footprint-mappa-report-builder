import { OcfRow, OcfAggregatedResults } from "@/types/ocf";

function formatScopeKey(key: string, prefix: string): string {
  return key
    .replace(prefix, "")
    .replace(/^\d+(_\d+)*_/, "")    // strip leading numeric segments like "1_1_", "2_1_1_"
    .replace(/_/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase())
    .trim();
}

export function calculateOcf(rows: OcfRow[]): OcfAggregatedResults {
  if (!rows || rows.length === 0) {
    return {
      totalCompanyEmissions: 0,
      emissionsByScope: { scope1: 0, scope2: 0, scope3: 0 },
      scope1Breakdown: [],
      scope2Breakdown: [],
      scope3Breakdown: [],
      breakdownByEntity: [],
      largestCategories: [],
    };
  }

  let totalCompanyEmissions = 0;
  let scope1 = 0;
  let scope2 = 0;
  let scope3 = 0;

  const entityBreakdown: Record<string, number> = {};
  const s1Categories: Record<string, number> = {};
  const s2Categories: Record<string, number> = {};
  const s3Categories: Record<string, number> = {};

  rows.forEach(row => {
    if (/^total\b/i.test(row.entity.trim())) return;

    totalCompanyEmissions += row.total_emissions;
    scope1 += row.total_scope_1;
    scope2 += row.total_scope_2;
    scope3 += row.total_scope_3;

    entityBreakdown[row.entity] = (entityBreakdown[row.entity] || 0) + row.total_emissions;

    Object.keys(row).forEach(key => {
      const val = Number(row[key]);
      if (isNaN(val)) return;

      if (key.startsWith('scope_1_') && !key.startsWith('total_')) {
        const label = formatScopeKey(key, 'scope_1_');
        s1Categories[label] = (s1Categories[label] || 0) + val;
      } else if (key.startsWith('scope_2_') && !key.startsWith('total_')) {
        const label = formatScopeKey(key, 'scope_2_');
        s2Categories[label] = (s2Categories[label] || 0) + val;
      } else if (key.startsWith('scope_3_') && !key.startsWith('total_')) {
        const label = formatScopeKey(key, 'scope_3_');
        s3Categories[label] = (s3Categories[label] || 0) + val;
      }
    });
  });

  const toSorted = (obj: Record<string, number>) =>
    Object.entries(obj)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

  const scope1Breakdown = toSorted(s1Categories).slice(0, 5);
  const scope2Breakdown = toSorted(s2Categories).slice(0, 5);
  const scope3Breakdown = toSorted(s3Categories).slice(0, 8);

  const breakdownByEntity = Object.entries(entityBreakdown)
    .map(([entity, total]) => ({ entity, total }))
    .sort((a, b) => b.total - a.total);

  const allCategories = toSorted({ ...s1Categories, ...s2Categories, ...s3Categories });
  const largestCategories = allCategories.slice(0, 5);

  return {
    totalCompanyEmissions,
    emissionsByScope: { scope1, scope2, scope3 },
    scope1Breakdown,
    scope2Breakdown,
    scope3Breakdown,
    breakdownByEntity,
    largestCategories
  };
}