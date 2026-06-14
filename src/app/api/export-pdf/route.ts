import { NextRequest, NextResponse } from "next/server";
import { launch } from "chrome-launcher";
import puppeteer from "puppeteer-core";
import fs from "fs";
import path from "path";

function getReportYear(data: any): number {
  return data?.reportYear || new Date().getFullYear();
}

// ---------- Formatting Helpers ----------
function fmt(v: number): string {
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(2) + " Mt";
  if (v >= 1_000) return (v / 1_000).toFixed(2) + " kt";
  return Math.round(v).toLocaleString() + " t";
}

function fmtShort(v: number): string {
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + "M";
  if (v >= 1_000) return (v / 1_000).toFixed(1) + "k";
  return String(Math.round(v));
}

// ---------- SVG Chart Helpers ----------
function donutSvg(data: { name: string; value: number }[], colors: string[], w: number, h: number): string {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return "";
  const cx = w / 2, cy = h / 2, or = Math.min(cx, cy) * 0.7, ir = or * 0.55;
  let current = -Math.PI / 2;
  const slices = data.map((d, i) => {
    const angle = (d.value / total) * 2 * Math.PI;
    const a1 = current, a2 = current + angle;
    const o1x = cx + or * Math.cos(a1), o1y = cy + or * Math.sin(a1);
    const o2x = cx + or * Math.cos(a2), o2y = cy + or * Math.sin(a2);
    const i1x = cx + ir * Math.cos(a1), i1y = cy + ir * Math.sin(a1);
    const i2x = cx + ir * Math.cos(a2), i2y = cy + ir * Math.sin(a2);
    const large = angle > Math.PI ? 1 : 0;
    const d2 = `M${o1x},${o1y} A${or},${or} 0 ${large} 1 ${o2x},${o2y} L${i2x},${i2y} A${ir},${ir} 0 ${large} 0 ${i1x},${i1y} Z`;
    const mid = current + angle / 2;
    const lx = cx + (or + 18) * Math.cos(mid);
    const ly = cy + (or + 18) * Math.sin(mid);
    const pct = ((d.value / total) * 100).toFixed(1);
    current += angle;
    return `<path d="${d2}" fill="${colors[i % colors.length]}" stroke="#fff" stroke-width="1.5"/>
      <text x="${lx}" y="${ly}" text-anchor="middle" font-size="10" fill="#374151" font-family="system-ui,sans-serif">${d.name} \u2014 ${pct}%</text>`;
  });
  const t = fmt(total);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
    ${slices.join("")}
    <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="14" font-weight="700" fill="#1c1c1c" font-family="system-ui,sans-serif">${t}</text>
    <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="9" fill="#6b7280" font-family="system-ui,sans-serif">CO₂e</text>
  </svg>`;
}

function barSvg(
  data: { name: string; value: number }[],
  color: string,
  w: number,
  h: number,
  horizontal: boolean
): string {
  if (data.length === 0) return "";
  const max = Math.max(...data.map((d) => d.value), 1);
  const pad = 10;
  const gap = 4;
  if (horizontal) {
    const barH = Math.max(18, (h - pad * 2 - gap * (data.length - 1)) / data.length);
    const labelW = 100;
    const chartW = w - labelW - pad * 2;
    const bars = data.map((d, i) => {
      const y = pad + i * (barH + gap);
      const bw = (d.value / max) * chartW;
      const v = fmtShort(d.value);
      return `<g>
        <text x="${pad}" y="${y + barH / 2 + 4}" font-size="10" fill="#374151" font-family="system-ui,sans-serif">${d.name}</text>
        <rect x="${pad + labelW}" y="${y}" width="${bw}" height="${barH}" fill="${color}" rx="3"/>
        <text x="${pad + labelW + bw + 4}" y="${y + barH / 2 + 4}" font-size="10" fill="#6b7280" font-family="system-ui,sans-serif">${v}</text>
      </g>`;
    });
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${bars.join("")}</svg>`;
  } else {
    const barW = Math.max(20, (w - pad * 2 - gap * (data.length - 1)) / data.length);
    const labelH = 40;
    const chartH = h - labelH - pad * 2;
    const bars = data.map((d, i) => {
      const x = pad + i * (barW + gap);
      const bh = (d.value / max) * chartH;
      const y = pad + chartH - bh;
      const v = fmtShort(d.value);
      const label = d.name.length > 12 ? d.name.slice(0, 11) + "…" : d.name;
      return `<g>
        <rect x="${x}" y="${y}" width="${barW}" height="${bh}" fill="${color}" rx="3"/>
        <text x="${x + barW / 2}" y="${y - 4}" text-anchor="middle" font-size="9" fill="#6b7280" font-family="system-ui,sans-serif">${v}</text>
        <text x="${x + barW / 2}" y="${pad + chartH + 14}" text-anchor="middle" font-size="8" fill="#374151" font-family="system-ui,sans-serif" transform="rotate(-15, ${x + barW / 2}, ${pad + chartH + 14})">${label}</text>
      </g>`;
    });
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${bars.join("")}</svg>`;
  }
}

function yearOverYearSvg(
  labels: string[],
  vals2023: number[],
  vals2024: number[],
  colors: string[],
  w: number,
  h: number
): string {
  const max = Math.max(...vals2023, ...vals2024, 1);
  const pad = 10, gap = 30, legendH = 22;
  const groupW = Math.max(30, (w - pad * 2 - gap * (labels.length - 1)) / labels.length);
  const barW = groupW * 0.35;
  const chartH = h - pad * 2 - legendH;
  const bars = labels.map((label, i) => {
    const x = pad + i * (groupW + gap);
    const v23 = vals2023[i] || 0;
    const v24 = vals2024[i] || 0;
    const bh23 = (v23 / max) * chartH;
    const bh24 = (v24 / max) * chartH;
    const y23 = pad + chartH - bh23;
    const y24 = pad + chartH - bh24;
    return `<g>
      <rect x="${x}" y="${y23}" width="${barW}" height="${Math.max(bh23, 1)}" fill="#9ca3af" rx="3"/>
      <text x="${x + barW/2}" y="${y23 - 4}" text-anchor="middle" font-size="8" fill="#6b7280">${fmtShort(v23)}</text>
      <rect x="${x + barW + 4}" y="${y24}" width="${barW}" height="${Math.max(bh24, 1)}" fill="${colors[i % colors.length]}" rx="3"/>
      <text x="${x + barW*1.5 + 4}" y="${y24 - 4}" text-anchor="middle" font-size="8" fill="#6b7280">${fmtShort(v24)}</text>
      <text x="${x + barW + 2}" y="${pad + chartH + 14}" text-anchor="middle" font-size="8" fill="#374151">${label.length > 10 ? label.slice(0, 9) + "…" : label}</text>
    </g>`;
  }).join("");
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
    ${bars}
    <rect x="10" y="${h - legendH + 4}" width="10" height="10" fill="#9ca3af" rx="2"/>
    <text x="24" y="${h - legendH + 12}" font-size="9" fill="#6b7280">2023</text>
    <rect x="70" y="${h - legendH + 4}" width="10" height="10" fill="#041282" rx="2"/>
    <text x="84" y="${h - legendH + 12}" font-size="9" fill="#6b7280">2024</text>
  </svg>`;
}

function narrativeForCategory(category: string, amount: number, pct: string, scope: string): string {
  const c = category.toLowerCase();
  const a = fmt(amount);
  const s = scope.replace(" ", "\u00a0");
  if (c.includes("mobile combustion") || c.includes("fleet") || c.includes("vehicle") || c.includes("car"))
    return `Emissions from the company's fleet of vehicles used for logistics, raw material transport, and operational travel. This source contributes ${a} (${pct}% of ${s}).`;
  if (c.includes("stationary combustion") || c.includes("natural gas") || c.includes("diesel") || c.includes("fuel oil") || c.includes("lpg") || c.includes("propane"))
    return `Direct emissions from the combustion of fuels in stationary equipment such as boilers, furnaces, and heaters. At ${a} (${pct}% of ${s}), it reflects the thermal energy demand of the organisation\u2019s production processes.`;
  if (c.includes("purchased electricity") || c.includes("grid") || c.includes("renewable"))
    return `Indirect emissions from purchased electricity consumed across all company facilities. The total of ${a} (${pct}% of ${s}) depends on both the volume consumed and the carbon intensity of the local grid mix.`;
  if (c.includes("purchased heat") || c.includes("steam") || c.includes("district heat"))
    return `Emissions from purchased heat or steam used in industrial processes. This category contributes ${a} (${pct}% of ${s}).`;
  if (c.includes("business travel") || c.includes("flight"))
    return `Emissions from business-related travel including flights and accommodation. This category accounts for ${a} (${pct}% of ${s}).`;
  if (c.includes("employee commuting") || c.includes("commute"))
    return `Emissions from employee commuting between home and work locations. This category contributes ${a} (${pct}% of ${s}).`;
  if (c.includes("upstream transport") || c.includes("transportation") || c.includes("freight") || c.includes("logistics") || c.includes("shipping") || c.includes("delivery"))
    return `Emissions from transportation and logistics activities within the value chain. This category contributes ${a} (${pct}% of ${s}).`;
  if (c.includes("raw material") || c.includes("purchased goods") || c.includes("supply"))
    return `Upstream emissions from the extraction, processing, and transportation of purchased goods and raw materials. At ${a} (${pct}% of ${s}), this is a key category for supply-chain decarbonisation.`;
  if (c.includes("waste") || c.includes("disposal") || c.includes("landfill"))
    return `Emissions associated with the disposal and treatment of waste generated during production. This category contributes ${a} (${pct}% of ${s}).`;
  if (c.includes("use of sold") || c.includes("end-of-life") || c.includes("downstream"))
    return `Downstream emissions from the use and end-of-life treatment of sold products. This category represents ${a} (${pct}% of ${s}).`;
  if (c.includes("capital") || c.includes("construction") || c.includes("asset") || c.includes("building"))
    return `Emissions from capital goods and construction activities. This category accounts for ${a} (${pct}% of ${s}).`;
  return `This category contributes ${a}, representing ${pct}% of ${s}. These emissions are associated with ${category.toLowerCase()} activities across the organisation\u2019s value chain.`;
}

// ---------- HTML Builder ----------
function buildHtml(data: any, insights: any, fmLogoBase64: string, relatsLogoBase64: string, rY: number): string {
  const total =
    (data.emissionsByScope?.scope1 || 0) +
    (data.emissionsByScope?.scope2 || 0) +
    (data.emissionsByScope?.scope3 || 0);
  const pct = (v: number) => (total > 0 ? ((v / total) * 100).toFixed(1) : "0");
  const pctOf = (v: number, of: number) => (of > 0 ? ((v / of) * 100).toFixed(1) : "0");
  const prev = data.previousYear;

  // Chart data
  const scopeData = [
    { name: "Scope 1", value: Math.round(data.emissionsByScope?.scope1 || 0) },
    { name: "Scope 2", value: Math.round(data.emissionsByScope?.scope2 || 0) },
    { name: "Scope 3", value: Math.round(data.emissionsByScope?.scope3 || 0) },
  ];
  const entityData = (data.breakdownByEntity || []).map((e: any) => ({
    name: e.entity, value: Math.round(e.total),
  }));
  const catData = (data.largestCategories || []).map((c: any) => ({
    name: c.category, value: Math.round(c.amount),
  }));

  const scopeColors = ["#041282", "#ff7983", "#fca65e"];
  const scopeChart = donutSvg(scopeData, scopeColors, 380, 280);
  const entityChart = barSvg(entityData, "#041282", 380, entityData.length * 40 + 40, true);
  const catChart = catData.length > 0 ? barSvg(catData, "#ff7983", 780, Math.max(160, catData.length * 30), true) : "";

  // Year-over-year chart
  const yoyLabels = ["Scope 1", "Scope 2", "Scope 3", "Total"];
  const yoy2024 = prev
    ? [prev.emissionsByScope.scope1, prev.emissionsByScope.scope2, prev.emissionsByScope.scope3, prev.totalCompanyEmissions]
    : [];
  const yoy2025 = [scopeData[0].value, scopeData[1].value, scopeData[2].value, total];
  const yoyChart = prev
    ? yearOverYearSvg(yoyLabels, yoy2024, yoy2025, ["#041282", "#ff7983", "#fca65e", "#1c1c1c"], 780, 260)
    : null;

  // Scope breakdown tables + narratives
  const scope1BreakdownHtml = (data.scope1Breakdown || [])
    .map((c: any) => `<tr><td>${c.category}</td><td style="text-align:right">${fmt(c.amount)}</td><td style="text-align:right">${pctOf(c.amount, data.emissionsByScope?.scope1 || 1)}%</td></tr>`)
    .join("");
  const scope1Narratives = (data.scope1Breakdown || [])
    .map((c: any, i: number) => `<div class="section-block"><h4>5.${i + 2}. ${c.category}</h4><p>${narrativeForCategory(c.category, c.amount, pctOf(c.amount, data.emissionsByScope?.scope1 || 1), "Scope 1")}</p></div>`)
    .join("\n");

  const scope2BreakdownHtml = (data.scope2Breakdown || [])
    .map((c: any) => `<tr><td>${c.category}</td><td style="text-align:right">${fmt(c.amount)}</td><td style="text-align:right">${pctOf(c.amount, data.emissionsByScope?.scope2 || 1)}%</td></tr>`)
    .join("");
  const scope2Narratives = (data.scope2Breakdown || [])
    .map((c: any, i: number) => `<div class="section-block"><h4>6.${i + 2}. ${c.category}</h4><p>${narrativeForCategory(c.category, c.amount, pctOf(c.amount, data.emissionsByScope?.scope2 || 1), "Scope 2")}</p></div>`)
    .join("\n");

  const scope3BreakdownHtml = (data.scope3Breakdown || [])
    .map((c: any) => `<tr><td>${c.category}</td><td style="text-align:right">${fmt(c.amount)}</td><td style="text-align:right">${pctOf(c.amount, data.emissionsByScope?.scope3 || 1)}%</td></tr>`)
    .join("");
  const scope3Narratives = (data.scope3Breakdown || [])
    .slice(0, 5)
    .map((c: any, i: number) => {
      const narrative = narrativeForCategory(c.category, c.amount, pctOf(c.amount, data.emissionsByScope?.scope3 || 1), "Scope 3");
      if (narrative.includes(`7.${i + 3}.`)) {
        console.warn(`HARDCODED NUMBER in narrative for "${c.category}":`, narrative);
      }
      return `<div class="section-block"><h4>7.${i + 2}. ${c.category}</h4><p>${narrative}</p></div>`;
    })
    .join("\n");

  // Intensity KPIs
  const revenue = data.revenue || null;
  const employees = data.employees || null;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"/><title>OCF Report</title>
<style>
  @page { margin: 80px 12mm 80px; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: system-ui, sans-serif; color: #0a0a0a; line-height: 1.5; padding: 0; word-break: keep-all; overflow-wrap: break-word; hyphens: none; }
  .page { max-width: 780px; margin: 0 auto; padding: 20px 10px; }
  .cover { text-align: center; padding: 120px 0; page-break-after: always; }
  .cover h1 { font-size: 28px; margin: 16px 0 32px; }
  .logo-row { display: flex; align-items: center; justify-content: center; gap: 48px; margin-bottom: 32px; }
  .logo-row img { height: 72px; }
  .section { margin-bottom: 24px; }
  .section-title { font-size: 18px; font-weight: 700; border-bottom: 3px solid #FF5710; padding-bottom: 6px; margin-bottom: 12px; color: #1c1c1c; word-break: keep-all; page-break-after: avoid; }
  .section h3 { font-size: 14px; font-weight: 600; margin-bottom: 6px; color: #1f2937; word-break: keep-all; page-break-after: avoid; }
  .section h4 { font-size: 13px; font-weight: 600; margin-bottom: 4px; color: #374151; word-break: keep-all; }
  p { font-size: 13px; line-height: 1.5; margin-bottom: 8px; color: #374151; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 12px; page-break-inside: avoid; }
  th, td { padding: 4px 8px; border: 1px solid #e5e7eb; text-align: left; word-break: keep-all; }
  th { background: #f9fafb; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #1c1c1c; }
  td { color: #374151; }
  td:first-child { white-space: nowrap; min-width: 200px; }
  .chart-row { display: flex; gap: 12px; margin-bottom: 12px; page-break-inside: avoid; }
  .chart-col { flex: 1; min-width: 0; }
  .chart-col h3 { text-align: center; font-size: 12px; font-weight: 600; color: #374151; margin-bottom: 6px; }
  .kpi-row { display: flex; gap: 8px; margin-bottom: 12px; page-break-inside: avoid; }
  .kpi-card { flex: 1; border: 1px solid #e5e7eb; border-radius: 4px; padding: 10px; text-align: center; }
  .kpi-card .kpi-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; margin-bottom: 2px; }
  .kpi-card .kpi-value { font-size: 16px; font-weight: 700; color: #1c1c1c; }
  .kpi-card .kpi-unit { font-size: 10px; color: #9ca3af; }
  .end-footer { text-align: center; font-size: 10px; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 12px; margin-top: 24px; }
  ul { font-size: 13px; color: #374151; padding-left: 20px; margin-bottom: 8px; }
  li { margin-bottom: 2px; }
  strong { color: #0a0a0a; }
  .note-box { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 4px; padding: 8px; margin-bottom: 12px; font-size: 12px; color: #0369a1; page-break-inside: avoid; }
  .section-block { page-break-inside: avoid; break-inside: avoid; margin-bottom: 15px; display: block; }
  .section-block h4 { clear: both; padding-top: 10px; display: block; font-size: 14px; font-weight: 600; margin-bottom: 6px; }
  .section-block p { display: block; }
</style></head>
<body>
<div class="page">
  <div class="cover">
    <h1>Organisational Carbon Footprint Report ${rY}</h1>
    <div class="logo-row">
      <img src="${fmLogoBase64}" alt="Footprint Mappa"/>
      <img src="${relatsLogoBase64}" alt="RELATS"/>
    </div>
    <div style="border-top:1px solid #d4d4d4;padding-top:20px;display:inline-block">
      <p style="font-size:12px;color:#737373;margin:0">Prepared by Footprint Mappa</p>
      <p style="font-size:12px;color:#737373;margin:4px 0 0">Generated: ${new Date().toLocaleDateString()}</p>
    </div>
  </div>

  <!-- 1. INTRODUCTION -->
  <div class="section">
    <h2 class="section-title">1. Introduction</h2>
    <p>This report presents the results of the ${rY} Organisational Carbon Footprint (OCF) assessment for RELATS S.A.U., conducted by Footprint Mappa. It provides a comprehensive and transparent overview of the organisation&rsquo;s climate impact, covering all material sources of greenhouse gas (GHG) emissions across its global operations.</p>
    <p>Relats is an international industrial group with production facilities across several countries, manufacturing advanced solutions for a wide range of industrial sectors including automotive, railway, energy, and construction. The study covers the company&rsquo;s operational footprint across all its manufacturing entities.</p>
    <p>The analysis covers the ${rY} calendar year. The assessment was performed in accordance with the GHG Protocol &ndash; Corporate Accounting and Reporting Standard and ISO 14064-1, ensuring methodological consistency, data quality, and credibility. This report serves as the formal documentation of the organisation&rsquo;s GHG inventory and supports its climate strategy and reporting obligations.</p>
  </div>

  <!-- 2. METHODOLOGICAL APPROACH -->
  <div class="section">
    <h2 class="section-title">2. Methodological Approach</h2>
    <p>The carbon footprint assessment was carried out in line with the GHG Protocol &ndash; Corporate Standard and the ISO 14064-1 methodology. The organisational boundary was defined under the operational control criterion, meaning all sites and activities managed directly by Relats were included within the assessment boundary.</p>
    <p>The operational boundary comprises three scopes, consistent with the Greenhouse Gas Protocol:</p>
    <ul>
      <li><strong>Scope 1</strong> — Direct GHG emissions from sources owned or controlled by the organisation, including combustion of fuels in stationary equipment and company-owned vehicles.</li>
      <li><strong>Scope 2</strong> — Indirect GHG emissions from the consumption of purchased electricity, heat, or steam.</li>
      <li><strong>Scope 3</strong> — All other indirect GHG emissions that occur in the value chain, including upstream activities (purchased goods, transport) and downstream activities (product use, end-of-life).</li>
    </ul>
    <p>The assessment covers ${data.breakdownByEntity?.length || 0} production entities. The calculation is based on a combination of primary activity data collected directly from the company&rsquo;s internal sources and secondary data from internationally recognised emission factor databases, including DEFRA, IEA, OCCC, ecoinvent, and EXIOBASE. Where primary data was unavailable, conservative estimates were applied based on industry benchmarks.</p>
    <p>Data quality was assessed using a qualitative traffic-light system (high, medium, low) based on the source reliability, temporal representativeness, and geographical specificity of each emission factor applied.</p>
  </div>

  <!-- 3. GLOBAL RESULTS -->
  <div class="section">
    <h2 class="section-title">3. Global Results (${rY})</h2>

    <h3>3.1 Total Emissions Overview</h3>
    <p>The total Organisational Carbon Footprint of Relats for ${rY} amounts to <strong>${fmt(total)}</strong>. The overall result reflects the cumulative impact of the company&rsquo;s production entities across all three scopes.</p>

    <div class="chart-row">
      <div class="chart-col">
        <h3>Share by Scope</h3>
        ${scopeChart}
      </div>
      <div class="chart-col">
        <h3>Share by Entity</h3>
        ${entityChart}
      </div>
    </div>

    <table>
      <thead><tr><th>Scope</th><th style="text-align:right">Emissions</th><th style="text-align:right">Share (%)</th></tr></thead>
      <tbody>
        <tr><td>Scope 1 — Direct Emissions</td><td style="text-align:right">${fmt(data.emissionsByScope?.scope1 || 0)}</td><td style="text-align:right">${pct(data.emissionsByScope?.scope1 || 0)}%</td></tr>
        <tr><td>Scope 2 — Indirect (Electricity)</td><td style="text-align:right">${fmt(data.emissionsByScope?.scope2 || 0)}</td><td style="text-align:right">${pct(data.emissionsByScope?.scope2 || 0)}%</td></tr>
        <tr><td>Scope 3 — Value Chain</td><td style="text-align:right">${fmt(data.emissionsByScope?.scope3 || 0)}</td><td style="text-align:right">${pct(data.emissionsByScope?.scope3 || 0)}%</td></tr>
      </tbody>
    </table>

    <p>When broken down by scope, the results show that Scope 3 emissions represent by far the largest share of the total footprint, accounting for <strong>${pct(data.emissionsByScope?.scope3 || 0)}%</strong> (${fmt(data.emissionsByScope?.scope3 || 0)}). Scope 2 contributes <strong>${pct(data.emissionsByScope?.scope2 || 0)}%</strong> (${fmt(data.emissionsByScope?.scope2 || 0)}), while Scope 1 represents <strong>${pct(data.emissionsByScope?.scope1 || 0)}%</strong> (${fmt(data.emissionsByScope?.scope1 || 0)}).</p>

    <h3>3.2 Emissions by Entity</h3>
    <table>
      <thead><tr><th>Entity</th><th style="text-align:right">Emissions</th><th style="text-align:right">Share (%)</th></tr></thead>
      <tbody>
        ${(data.breakdownByEntity || []).map((e: any) => `<tr><td>${e.entity}</td><td style="text-align:right">${fmt(e.total)}</td><td style="text-align:right">${pct(e.total)}%</td></tr>`).join("")}
      </tbody>
    </table>

    <h3>3.3 Top Emission Categories</h3>
    ${catData.length > 0 ? `<div>${catChart}</div>` : "<p>No category breakdown data available.</p>"}

    <h3>3.4 Emission Intensity</h3>
    ${revenue ? `
    <div class="kpi-row">
      <div class="kpi-card">
        <div class="kpi-label">Total Emissions</div>
        <div class="kpi-value">${fmt(total)}</div>
        <div class="kpi-unit">CO₂e</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Revenue</div>
        <div class="kpi-value">${(revenue / 1_000_000).toFixed(1)}</div>
        <div class="kpi-unit">M ${data.currency || "EUR"}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Intensity</div>
        <div class="kpi-value">${(total / revenue * 1_000).toFixed(2)}</div>
        <div class="kpi-unit">kg CO₂e / ${data.currency || "EUR"}</div>
      </div>
      ${employees ? `
      <div class="kpi-card">
        <div class="kpi-label">Per Employee</div>
        <div class="kpi-value">${fmt(total / employees)}</div>
        <div class="kpi-unit">CO₂e / employee</div>
      </div>` : ""}
    </div>` : `
    <div class="note-box">
      <strong>Note:</strong> Emission intensity metrics (e.g. kg CO₂e per revenue, per employee) provide context on eco-efficiency and enable benchmarking against industry peers. To include these metrics, provide revenue and employee data in the report input.
    </div>`}

    <h3>3.5 Year-over-Year Comparison</h3>
    ${yoyChart ? `
    <p>The comparison between ${rY - 1} (baseline) and ${rY} enables an assessment of emission trends and the effectiveness of reduction initiatives.</p>
    <div style="text-align:center">${yoyChart}</div>
    ${prev ? `<p>The total organisational footprint changed from <strong>${fmt(prev.totalCompanyEmissions)}</strong> in ${rY - 1} to <strong>${fmt(total)}</strong> in ${rY}, representing a <strong>${((total - prev.totalCompanyEmissions) / prev.totalCompanyEmissions * 100).toFixed(1)}%</strong> ${total >= prev.totalCompanyEmissions ? "increase" : "reduction"}.</p>` : ""}
    ` : `
    <div class="note-box">
      <strong>Note:</strong> Year-over-year trend analysis requires baseline emission data from a prior reporting period (${rY - 1}). To activate this section, provide the previous year's inventory data. Once available, the report will automatically generate a comparative bar chart and trend commentary.
    </div>`}
  </div>

  ${insights?.comparativeAnalysis ? `<div class="section">
    <h2 class="section-title">4. Comparative Analysis</h2>
    <p>${insights.comparativeAnalysis}</p>
  </div>` : ""}

  <!-- 5. SCOPE 1 -->
  <div class="section">
    <h2 class="section-title">5. Scope 1 — Direct Emissions</h2>
    <h3>5.1 Overview</h3>
    <p>Scope 1 covers the direct greenhouse gas emissions arising from fuel use within Relats&rsquo; operations, including stationary combustion (boilers, furnaces, heaters) and mobile combustion (company-owned vehicles). Total Scope 1 emissions amount to <strong>${fmt(data.emissionsByScope?.scope1 || 0)}</strong>, representing <strong>${pct(data.emissionsByScope?.scope1 || 0)}%</strong> of the total organisational footprint.</p>
    ${data.scope1Breakdown?.length > 0 ? `
    <table>
      <thead><tr><th>Source</th><th style="text-align:right">Emissions</th><th style="text-align:right">Share of S1 (%)</th></tr></thead>
      <tbody>${scope1BreakdownHtml}</tbody>
    </table>
    ${scope1Narratives}
    ` : "<p>No detailed Scope 1 breakdown available.</p>"}
  </div>

  <!-- 6. SCOPE 2 -->
  <div class="section">
    <h2 class="section-title">6. Scope 2 — Indirect Emissions from Purchased Electricity</h2>
    <h3>6.1 Overview</h3>
    <p>Scope 2 covers the indirect greenhouse gas emissions arising from the consumption of electricity purchased by Relats to power its production processes and administrative operations. Total Scope 2 emissions amount to <strong>${fmt(data.emissionsByScope?.scope2 || 0)}</strong>, representing <strong>${pct(data.emissionsByScope?.scope2 || 0)}%</strong> of the total organisational footprint.</p>
    ${data.scope2Breakdown?.length > 0 ? `
    <table>
      <thead><tr><th>Source</th><th style="text-align:right">Emissions</th><th style="text-align:right">Share of S2 (%)</th></tr></thead>
      <tbody>${scope2BreakdownHtml}</tbody>
    </table>
    ${scope2Narratives}
    ` : "<p>No detailed Scope 2 breakdown available.</p>"}
  </div>

  <!-- 7. SCOPE 3 -->
  <div class="section">
    <h2 class="section-title">7. Scope 3 — Other Indirect Emissions</h2>
    <h3>7.1 Overview</h3>
    <p>Scope 3 encompasses all other indirect greenhouse gas emissions that occur outside Relats&rsquo; direct operations, both upstream and downstream across its value chain. Total Scope 3 emissions amount to <strong>${fmt(data.emissionsByScope?.scope3 || 0)}</strong>, representing <strong>${pct(data.emissionsByScope?.scope3 || 0)}%</strong> of the total organisational footprint.</p>
    ${data.scope3Breakdown?.length > 0 ? `
    <table>
      <thead><tr><th>Category</th><th style="text-align:right">Emissions</th><th style="text-align:right">Share of S3 (%)</th></tr></thead>
      <tbody>${scope3BreakdownHtml}</tbody>
    </table>
    <h3>7.2 Key Category Analysis</h3>
    ${scope3Narratives}
    ` : "<p>No detailed Scope 3 breakdown available.</p>"}
  </div>

  ${insights?.conclusions ? `<div class="section">
    <h2 class="section-title">8. Overall Conclusions and Outlook</h2>
    <p>${insights.conclusions}</p>
  </div>` : ""}

  ${insights?.recommendations ? `<div class="section">
    <h2 class="section-title">9. Strategic Recommendations for Carbon Footprint Improvement</h2>
    <p>${insights.recommendations}</p>
  </div>` : ""}

  <div class="end-footer">
    <p>Footprint Mappa — Organisational Carbon Footprint Report ${rY}</p>
    <p>Prepared for RELATS S.A.U. — Generated with Footprint Mappa Report Builder</p>
  </div>
</div>
</body></html>`;
}

// ---------- Fallback Insights (mirrors generate-ai logic) ----------
function generateFallbackInsights(data: any, year: number) {
  const scope1Pct = data.emissionsByScope?.scope1 > 0
    ? ((data.emissionsByScope.scope1 / (data.emissionsByScope.scope1 + data.emissionsByScope.scope2 + data.emissionsByScope.scope3)) * 100).toFixed(1) : "0";
  const scope2Pct = data.emissionsByScope?.scope2 > 0
    ? ((data.emissionsByScope.scope2 / (data.emissionsByScope.scope1 + data.emissionsByScope.scope2 + data.emissionsByScope.scope3)) * 100).toFixed(1) : "0";
  const scope3Pct = data.emissionsByScope?.scope3 > 0
    ? ((data.emissionsByScope.scope3 / (data.emissionsByScope.scope1 + data.emissionsByScope.scope2 + data.emissionsByScope.scope3)) * 100).toFixed(1) : "0";
  const topEntity = data.breakdownByEntity?.[0];
  const topCategory = data.largestCategories?.[0];
  return {
    comparativeAnalysis: `The emissions breakdown reveals a clear pattern: Scope 3 is by far the dominant scope at ${scope3Pct}% of total emissions, followed by Scope 2 at ${scope2Pct}% and Scope 1 at ${scope1Pct}%. Among the ${data.breakdownByEntity?.length || 0} reporting entities, the distribution reflects their relative size and operational intensity. The top contributors across all scopes are ${(data.largestCategories || []).map((c: any, i: number) => `${i + 1}) ${c.category}`).join(', ')}, which together represent the majority of total emissions.`,
    conclusions: `The ${year} assessment confirms that the organisation's carbon footprint is predominantly value-chain driven, with Scope 3 accounting for ${scope3Pct}% of total emissions. This pattern is consistent with manufacturing companies that rely on complex international supply chains. Overall, the ${year} footprint provides a solid foundation for the next phase of the organisation's decarbonisation journey. Strengthening supplier partnerships, investing in low-carbon materials, and embedding sustainability into operational decisions will be key to achieving meaningful long-term reductions.`,
    recommendations: `Prioritise engagement with key suppliers in the "${topCategory?.category || 'main'}" category, as it represents the largest share of Scope 3 emissions and offers the greatest reduction potential. Expand the use of renewable electricity across all production sites — currently Scope 2 accounts for ${scope2Pct}% of the total. Establish a data quality improvement programme to enhance traceability and granularity of activity data. Integrate carbon performance metrics into procurement decisions and capital investment evaluations.`,
  };
}

// ---------- Route Handler ----------
export async function POST(req: NextRequest) {
  try {
    const { data, insights } = await req.json();
    if (!data) {
      return NextResponse.json({ error: "No data provided" }, { status: 400 });
    }

    const publicDir = path.join(process.cwd(), "public", "images");
    const fmBuffer = fs.readFileSync(path.join(publicDir, "logo-footprint-mappa.png"));
    const relatsBuffer = fs.readFileSync(path.join(publicDir, "logo-relats.png"));
    const fmLogoBase64 = `data:image/png;base64,${fmBuffer.toString("base64")}`;
    const relatsLogoBase64 = `data:image/png;base64,${relatsBuffer.toString("base64")}`;

    const rY = getReportYear(data);
    // Auto-generate insights if not provided, so PDF always includes all sections
    const resolvedInsights = insights && (insights.comparativeAnalysis || insights.conclusions || insights.recommendations)
      ? insights
      : generateFallbackInsights(data, rY);
    const html = buildHtml(data, resolvedInsights, fmLogoBase64, relatsLogoBase64, rY);

    let browser;
    let chromeInstance;
    try {
      browser = await puppeteer.connect({
        browserURL: `http://127.0.0.1:${9222}`,
      });
    } catch {
      chromeInstance = await launch({
        chromeFlags: ["--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
      });
      browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chromeInstance.port}` });
    }

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" as any });
    await page.addStyleTag({ content: "body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }" });

    const pdf = await page.pdf({
      format: "A4",
      margin: { top: "80px", bottom: "80px", left: "12mm", right: "12mm" },
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: `<div style="width:100%;height:48px;display:flex;align-items:center;justify-content:space-between;padding:0 12mm;border-bottom:1px solid #e5e7eb;font-size:11px;color:#9ca3af;font-family:system-ui,sans-serif;box-sizing:border-box;margin:0">
        <div style="display:flex;align-items:center;gap:12px">
          <img src="${fmLogoBase64}" style="height:32px"/>
          <span>OCF Report ${rY}</span>
        </div>
        <img src="${relatsLogoBase64}" style="height:32px"/>
      </div>`,
      footerTemplate: `<div style="width:100%;height:36px;display:flex;align-items:center;justify-content:center;border-top:1px solid #e5e7eb;font-size:10px;color:#9ca3af;font-family:system-ui,sans-serif;box-sizing:border-box;margin:0">
        Footprint Mappa — Organisational Carbon Footprint Report ${rY}
      </div>`,
    });
    const pdfBuffer = Buffer.from(pdf);

    await browser.close();
    if (chromeInstance) chromeInstance.kill();

    return new NextResponse(pdfBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="OCF_Report_${new Date().toISOString().split("T")[0]}.pdf"`,
      },
    });
  } catch (err: any) {
    console.error("PDF export error:", err);
    return NextResponse.json({ error: err.message || "Failed to generate PDF" }, { status: 500 });
  }
}
