import { NextResponse } from "next/server";
import { OcfAggregatedResults } from "@/types/ocf";

function fmt(v: number): string {
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(2) + " Mt";
  if (v >= 1_000) return (v / 1_000).toFixed(2) + " kt";
  return Math.round(v).toLocaleString() + " t";
}

function buildFallback(data: OcfAggregatedResults, year: number) {
  const scope1Pct = ((data.emissionsByScope.scope1 / data.totalCompanyEmissions) * 100).toFixed(1);
  const scope2Pct = ((data.emissionsByScope.scope2 / data.totalCompanyEmissions) * 100).toFixed(1);
  const scope3Pct = ((data.emissionsByScope.scope3 / data.totalCompanyEmissions) * 100).toFixed(1);
  const topEntity = data.breakdownByEntity[0];
  const topEntityPct = topEntity ? ((topEntity.total / data.totalCompanyEmissions) * 100).toFixed(1) : "0";
  const topCategory = data.largestCategories[0];
  const topCategoryPct = topCategory ? ((topCategory.amount / data.emissionsByScope.scope3) * 100).toFixed(1) : "0";

  return {
    executiveSummary: [
      `In ${year}, the organisation's total carbon footprint reached ${fmt(data.totalCompanyEmissions)}, representing the cumulative impact of its global operations.`,
      `The assessment covers ${data.breakdownByEntity.length} production entities and follows the GHG Protocol Corporate Standard and ISO 14064-1 methodology.`,
      `Scope 3 emissions dominate the footprint, accounting for ${scope3Pct}% of total emissions (${fmt(data.emissionsByScope.scope3)}). This is consistent with the company's industrial profile, where the majority of emissions are linked to the upstream and downstream value chain.`,
      `The largest contributor among entities is "${topEntity.entity}", responsible for ${topEntityPct}% of total emissions. The most significant Scope 3 category is "${topCategory.category}", contributing ${topCategoryPct}% of indirect emissions.`,
    ].join(' '),
    comparativeAnalysis: [
      `The emissions breakdown reveals a clear pattern: Scope 3 is by far the dominant scope at ${scope3Pct}% of total emissions, followed by Scope 2 at ${scope2Pct}% and Scope 1 at ${scope1Pct}%.`,
      `Among the ${data.breakdownByEntity.length} reporting entities, ${data.breakdownByEntity[0].entity} leads with ${fmt(data.breakdownByEntity[0].total)}, reflecting its relative size and operational intensity.`,
      data.breakdownByEntity.length > 1 ? `The remaining entities (${data.breakdownByEntity.slice(1).map(e => `${e.entity}: ${fmt(e.total)}`).join(', ')}) contribute the remainder, highlighting the importance of a multi-site reduction strategy.` : '',
      `In terms of emission categories, the top contributors across all scopes are ${data.largestCategories.map((c, i) => `${i + 1}) ${c.category}`).join(', ')}, which together represent the majority of total emissions.`,
    ].filter(Boolean).join(' '),
    conclusions: [
      `The ${year} assessment confirms that the organisation's carbon footprint is predominantly value-chain driven, with Scope 3 accounting for ${scope3Pct}% of total emissions. This pattern is consistent with manufacturing companies that rely on complex international supply chains.`,
      `The largest entity contributor is "${topEntity.entity}" at ${topEntityPct}% of total emissions, while the most significant Scope 3 category is "${topCategory.category}" (${topCategoryPct}% of indirect emissions). These areas represent the greatest opportunities for targeted reduction initiatives.`,
      `Overall, the ${year} footprint provides a solid foundation for the next phase of the organisation's decarbonisation journey. Strengthening supplier partnerships, investing in low-carbon materials, and embedding sustainability into operational decisions will be key to achieving meaningful long-term reductions.`,
    ].join(' '),
    recommendations: [
      `Prioritise engagement with key suppliers in the "${topCategory.category}" category, as it represents the largest share of Scope 3 emissions and offers the greatest reduction potential.`,
      `Expand the use of renewable electricity across all production sites. Currently, Scope 2 emissions account for ${scope2Pct}% of the total, and transitioning to renewable energy contracts or on-site generation can significantly reduce this share.`,
      `Establish a data quality improvement programme to enhance traceability and granularity of activity data, particularly for Scope 3 categories, enabling more accurate reduction target setting and progress tracking.`,
      `Integrate carbon performance metrics into procurement decisions and capital investment evaluations to ensure that emission reduction is embedded in the company's core operational and strategic processes.`,
    ].join(' '),
  };
}

export async function POST(request: Request) {
  try {
    const { data, year } = await request.json() as { data: OcfAggregatedResults; year?: number };
    if (!data) {
      return NextResponse.json({ error: "No data provided" }, { status: 400 });
    }

    const reportYear = year || data?.reportYear || new Date().getFullYear();
    const result = buildFallback(data, reportYear);
    return NextResponse.json({ success: true, ...result });

  } catch (error: any) {
    console.error("AI generation error:", error);
    return NextResponse.json({ 
      success: false, 
      executiveSummary: "Error generating insights.",
      comparativeAnalysis: "",
      conclusions: "",
      recommendations: ""
    });
  }
}
