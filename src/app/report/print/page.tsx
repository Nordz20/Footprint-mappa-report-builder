"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Printer, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReportStore } from "@/lib/store";

export default function PrintReportPage() {
  const router = useRouter();
  const data = useReportStore((state) => state.data);
  const insights = useReportStore((state) => state.insights);
  const clearData = useReportStore((state) => state.clearData);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (downloading || !data) return;
    setDownloading(true);
    try {
      const res = await fetch("/api/export-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data, insights }),
      });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `OCF_Report_${new Date().toISOString().split("T")[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error("PDF export failed:", err);
      alert("Failed to generate PDF. Please use Print (Ctrl+P) and select 'Save as PDF'.");
    } finally {
      setDownloading(false);
    }
  };

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (mounted && !data) {
      router.replace('/');
    }
  }, [mounted, data, router]);

  if (!mounted) return null;

  if (!data) {
    return (
      <main className="min-h-screen p-8 flex items-center justify-center">
        <p className="text-lg text-neutral-500">No data available. Please upload an OCF CSV file first.</p>
      </main>
    );
  }

  const formatPct = (v: number) => ((v / data.totalCompanyEmissions) * 100).toFixed(1);
  const scopePct = (scope: number) => {
    const total = data.emissionsByScope.scope1 + data.emissionsByScope.scope2 + data.emissionsByScope.scope3;
    if (total === 0) return "0";
    return ((scope / total) * 100).toFixed(1);
  };

  const s1Pct = scopePct(data.emissionsByScope.scope1);
  const s2Pct = scopePct(data.emissionsByScope.scope2);
  const s3Pct = scopePct(data.emissionsByScope.scope3);
  const totalFormatted = Math.round(data.totalCompanyEmissions).toLocaleString();
  const reportYear = data.reportYear || new Date().getFullYear();

  return (
    <main className="print-report">
      {/* Print Header */}
      <div className="no-print fixed top-0 left-0 right-0 bg-white border-b z-50 px-6 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => router.back()}>Back</Button>
          <Button variant="ghost" size="sm" onClick={() => { clearData(); router.push("/"); }}>
            <RotateCcw className="w-4 h-4 mr-1" /> New Report
          </Button>
        </div>
        <h1 className="text-sm font-medium text-neutral-500">OCF Report — Print Preview</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()} title="Print or Save as PDF via browser">
            <Printer className="w-4 h-4 mr-1" />
            Print
          </Button>
          <Button onClick={handleDownload} disabled={downloading}>
          {downloading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Download className="w-4 h-4 mr-2" />
          )}
          {downloading ? "Generating..." : "Download PDF"}
        </Button>
      </div>
      </div>

      {/* Page header for print */}
      <header className="print-header">
        <img src="/images/logo-footprint-mappa.png" alt="Footprint Mappa" className="h-8" />
        <span className="text-xs text-neutral-400">OCF Report {reportYear}</span>
        <img src="/images/logo-relats.png" alt="RELATS" className="h-8" />
      </header>

      <div className="print-content max-w-4xl mx-auto px-8 py-8">
        {/* ===== COVER PAGE ===== */}
        <section className="cover-page text-center" style={{ paddingTop: '8rem', paddingBottom: '8rem' }}>
          <div className="max-w-xl mx-auto">
            <div className="flex items-center justify-center gap-12 mb-10">
              <img src="/images/logo-footprint-mappa.png" alt="Footprint Mappa" className="h-16" />
              <img src="/images/logo-relats.png" alt="RELATS" className="h-16" />
            </div>
            <h1 className="text-3xl font-bold text-neutral-900 mb-3 leading-tight">Organisational Carbon Footprint Report</h1>
            <p className="text-xl font-semibold report-cover-subtitle mb-8">{reportYear}</p>
            <p className="text-base text-neutral-600 mb-2">RELATS S.A.U.</p>
            <div className="w-16 h-0.5 bg-[#FF5710] mx-auto my-6"></div>
            <p className="text-sm text-neutral-400">Prepared by Footprint Mappa</p>
            <p className="text-sm text-neutral-400">Generated: {new Date().toLocaleDateString()}</p>
          </div>
        </section>

        {/* ===== 1. INTRODUCTION ===== */}
        <section className="mb-16">
          <h2 className="text-xl font-bold text-neutral-900 mb-4 pb-2 report-section-title">1. Introduction</h2>
          <p className="text-sm leading-relaxed text-neutral-700 mb-3">
            This report summarises the results of RELATS S.A.U.&rsquo;s {reportYear} Organisational Carbon Footprint (OCF) assessment,
            conducted by Footprint Mappa. It provides a comprehensive and transparent overview of the company&rsquo;s climate impact,
            presenting its greenhouse gas emissions and reflecting on the data quality, traceability, and overall footprint management.
          </p>
          <p className="text-sm leading-relaxed text-neutral-700 mb-3">
            Relats is an international industrial group with production facilities across several countries, manufacturing advanced
            solutions for a wide range of industrial sectors. The study covers the company&rsquo;s operational footprint across its
            manufacturing entities.
          </p>
          <p className="text-sm leading-relaxed text-neutral-700">
            The analysis covers the {reportYear} calendar year. The assessment was performed in accordance with the GHG Protocol
            &ndash; Corporate Accounting and Reporting Standard and ISO 14064-1, ensuring methodological consistency and credibility.
          </p>
        </section>

        {/* ===== 2. METHODOLOGICAL APPROACH ===== */}
        <section className="mb-16">
          <h2 className="text-xl font-bold text-neutral-900 mb-4 pb-2 report-section-title">2. Methodological Approach</h2>
          <p className="text-sm leading-relaxed text-neutral-700 mb-3">
            The carbon footprint assessment was carried out in line with the GHG Protocol &ndash; Corporate Standard and the ISO 14064-1
            methodology. The footprint was defined under the operational control criterion, meaning all sites and activities managed
            directly by Relats were included within the assessment boundary.
          </p>
          <p className="text-sm leading-relaxed text-neutral-700 mb-3">
            The operational boundary comprises three scopes of emissions:
          </p>
          <ul className="list-disc pl-6 text-sm text-neutral-700 mb-3 space-y-1">
            <li><strong>Scope 1</strong> &mdash; Direct emissions from fuels used in combustion equipment and company vehicles.</li>
            <li><strong>Scope 2</strong> &mdash; Indirect emissions from the consumption of purchased electricity.</li>
            <li><strong>Scope 3</strong> &mdash; All other indirect emissions throughout the value chain, both upstream and downstream.</li>
          </ul>
          <p className="text-sm leading-relaxed text-neutral-700">
            The assessment covers {data.breakdownByEntity.length} production entities. The calculation is based on a combination of
            primary data collected directly from the company&rsquo;s internal sources and secondary data drawn from internationally
            recognised emission factor databases, such as DEFRA, IEA, OCCC, ecoinvent, and EXIOBASE.
          </p>
        </section>

        {/* ===== 3. GLOBAL RESULTS ===== */}
        <section className="mb-16">
          <h2 className="text-xl font-bold text-neutral-900 mb-4 pb-2 report-section-title">3. Global Results ({reportYear})</h2>
          <p className="text-sm leading-relaxed text-neutral-700 mb-4">
            The total Organisational Carbon Footprint of Relats for {reportYear} amounts to <strong>{totalFormatted} tCO₂e</strong>.
            The overall result reflects the cumulative impact of the company&rsquo;s production entities.
          </p>

          <table className="data-table mb-6">
            <thead>
              <tr>
                <th>Scope</th>
                <th className="text-right">Emissions (tCO₂e)</th>
                <th className="text-right">Share (%)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Scope 1 &mdash; Direct Emissions</td>
                <td className="text-right">{Math.round(data.emissionsByScope.scope1).toLocaleString()}</td>
                <td className="text-right">{s1Pct}%</td>
              </tr>
              <tr>
                <td>Scope 2 &mdash; Indirect (Electricity)</td>
                <td className="text-right">{Math.round(data.emissionsByScope.scope2).toLocaleString()}</td>
                <td className="text-right">{s2Pct}%</td>
              </tr>
              <tr>
                <td>Scope 3 &mdash; Value Chain</td>
                <td className="text-right">{Math.round(data.emissionsByScope.scope3).toLocaleString()}</td>
                <td className="text-right">{s3Pct}%</td>
              </tr>
            </tbody>
          </table>

          <p className="text-sm leading-relaxed text-neutral-700 mb-4">
            When broken down by scope, the results show that Scope 3 emissions represent by far the largest share of the total
            footprint, accounting for <strong>{s3Pct}%</strong> ({Math.round(data.emissionsByScope.scope3).toLocaleString()} tCO₂e).
            Scope 2 contributes <strong>{s2Pct}%</strong> ({Math.round(data.emissionsByScope.scope2).toLocaleString()} tCO₂e),
            while Scope 1 represents <strong>{s1Pct}%</strong> ({Math.round(data.emissionsByScope.scope1).toLocaleString()} tCO₂e).
          </p>

          {/* Intensity KPIs */}
          {data.revenue && (
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="p-3 bg-neutral-50 rounded-lg border text-center">
                <p className="text-xs font-medium text-neutral-500 uppercase">Total Emissions</p>
                <p className="text-lg font-bold">{totalFormatted} <span className="text-xs font-normal text-neutral-500">tCO₂e</span></p>
              </div>
              {data.revenue && (
                <div className="p-3 bg-neutral-50 rounded-lg border text-center">
                  <p className="text-xs font-medium text-neutral-500 uppercase">Intensity</p>
                  <p className="text-lg font-bold">{(data.totalCompanyEmissions / data.revenue * 1000).toFixed(2)} <span className="text-xs font-normal text-neutral-500">kg CO₂e / {data.currency || "EUR"}</span></p>
                </div>
              )}
              {data.employees && (
                <div className="p-3 bg-neutral-50 rounded-lg border text-center">
                  <p className="text-xs font-medium text-neutral-500 uppercase">Per Employee</p>
                  <p className="text-lg font-bold">{Math.round(data.totalCompanyEmissions / data.employees).toLocaleString()} <span className="text-xs font-normal text-neutral-500">tCO₂e / empl.</span></p>
                </div>
              )}
            </div>
          )}

          <h3 className="text-base font-semibold text-neutral-800 mb-2">Emissions by Entity</h3>
          <table className="data-table mb-6">
            <thead>
              <tr>
                <th>Entity</th>
                <th className="text-right">Emissions (tCO₂e)</th>
                <th className="text-right">Share (%)</th>
              </tr>
            </thead>
            <tbody>
              {data.breakdownByEntity.map((e) => (
                <tr key={e.entity}>
                  <td>{e.entity}</td>
                  <td className="text-right">{Math.round(e.total).toLocaleString()}</td>
                  <td className="text-right">{formatPct(e.total)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* ===== 4. COMPARATIVE ANALYSIS ===== */}
        {insights?.comparativeAnalysis && (
          <section className="mb-16 page-break-section">
            <h2 className="text-xl font-bold text-neutral-900 mb-4 pb-2 report-section-title">4. Comparative Analysis</h2>
            <p className="text-sm leading-relaxed text-neutral-700">{insights.comparativeAnalysis}</p>
          </section>
        )}

        {/* ===== 5. SCOPE 1 – DIRECT EMISSIONS ===== */}
        <section className="mb-16 page-break-section">
          <h2 className="text-xl font-bold text-neutral-900 mb-4 pb-2 report-section-title">5. Scope 1 &mdash; Direct Emissions</h2>
          <p className="text-sm leading-relaxed text-neutral-700 mb-3">
            Scope 1 covers the direct greenhouse gas emissions arising from fuel use within Relats&rsquo; operations.
            Total Scope 1 emissions amount to <strong>{Math.round(data.emissionsByScope.scope1).toLocaleString()} tCO₂e</strong>,
            representing <strong>{s1Pct}%</strong> of the total organisational footprint.
          </p>

          {data.scope1Breakdown.length > 0 && (
            <>
              <table className="data-table mb-3">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th className="text-right">Emissions (tCO₂e)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.scope1Breakdown.map((c) => (
                    <tr key={c.category}>
                      <td>{c.category}</td>
                      <td className="text-right">{Math.round(c.amount).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-sm leading-relaxed text-neutral-700">
                The dominant source is <strong>{data.scope1Breakdown[0].category}</strong>, accounting for
                {data.scope1Breakdown.length > 1
                  ? ` ${((data.scope1Breakdown[0].amount / data.emissionsByScope.scope1) * 100).toFixed(1)}% of Scope 1 emissions.`
                  : ' the entirety of Scope 1 emissions.'}
              </p>
            </>
          )}
        </section>

        {/* ===== 6. SCOPE 2 – INDIRECT (ELECTRICITY) ===== */}
        <section className="mb-16 page-break-section">
          <h2 className="text-xl font-bold text-neutral-900 mb-4 pb-2 report-section-title">6. Scope 2 &mdash; Indirect Emissions from Purchased Electricity</h2>
          <p className="text-sm leading-relaxed text-neutral-700 mb-3">
            Scope 2 covers the indirect greenhouse gas emissions arising from the consumption of electricity purchased by
            Relats to power its production processes and administrative operations.
            Total Scope 2 emissions amount to <strong>{Math.round(data.emissionsByScope.scope2).toLocaleString()} tCO₂e</strong>,
            representing <strong>{s2Pct}%</strong> of the total organisational footprint.
          </p>

          {data.scope2Breakdown.length > 0 && (
            <table className="data-table mb-3">
              <thead>
                <tr>
                  <th>Source</th>
                  <th className="text-right">Emissions (tCO₂e)</th>
                </tr>
              </thead>
              <tbody>
                {data.scope2Breakdown.map((c) => (
                  <tr key={c.category}>
                    <td>{c.category}</td>
                    <td className="text-right">{Math.round(c.amount).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* ===== 7. SCOPE 3 – VALUE CHAIN ===== */}
        <section className="mb-16 page-break-section">
          <h2 className="text-xl font-bold text-neutral-900 mb-4 pb-2 report-section-title">7. Scope 3 &mdash; Other Indirect Emissions</h2>
          <p className="text-sm leading-relaxed text-neutral-700 mb-3">
            Scope 3 encompasses all other indirect greenhouse gas emissions that occur outside Relats&rsquo; direct operations,
            both upstream and downstream across its value chain. Total Scope 3 emissions amount to
            <strong> {Math.round(data.emissionsByScope.scope3).toLocaleString()} tCO₂e</strong>,
            representing <strong>{s3Pct}%</strong> of the total organisational footprint.
          </p>

          <h3 className="text-base font-semibold text-neutral-800 mb-2">Top Scope 3 Categories</h3>

          {data.scope3Breakdown.length > 0 && (
            <>
              <table className="data-table mb-3">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th className="text-right">Emissions (tCO₂e)</th>
                    <th className="text-right">Share of S3 (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.scope3Breakdown.map((c) => (
                    <tr key={c.category}>
                      <td>{c.category}</td>
                      <td className="text-right">{Math.round(c.amount).toLocaleString()}</td>
                      <td className="text-right">
                        {((c.amount / data.emissionsByScope.scope3) * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-sm leading-relaxed text-neutral-700">
                The largest category is <strong>{data.scope3Breakdown[0].category}</strong> at
                {Math.round(data.scope3Breakdown[0].amount).toLocaleString()} tCO₂e, representing
                {((data.scope3Breakdown[0].amount / data.emissionsByScope.scope3) * 100).toFixed(1)}% of Scope 3.
              </p>
            </>
          )}
        </section>

        {/* ===== 8. CONCLUSIONS ===== */}
        {insights?.conclusions && (
          <section className="mb-16 page-break-section">
            <h2 className="text-xl font-bold text-neutral-900 mb-4 pb-2 report-section-title">8. Overall Conclusions and Outlook</h2>
            <p className="text-sm leading-relaxed text-neutral-700">{insights.conclusions}</p>
          </section>
        )}

        {/* ===== 9. STRATEGIC RECOMMENDATIONS ===== */}
        {insights?.recommendations && (
          <section className="mb-16 page-break-section">
            <h2 className="text-xl font-bold text-neutral-900 mb-4 pb-2 report-section-title">9. Strategic Recommendations for Carbon Footprint Improvement</h2>
            <p className="text-sm leading-relaxed text-neutral-700">{insights.recommendations}</p>
          </section>
        )}

        {/* ===== FOOTER ===== */}
        <footer className="text-center text-xs text-neutral-400 border-t border-neutral-200 pt-6 mt-12">
          <p>Footprint Mappa &mdash; Organisational Carbon Footprint Report {reportYear}</p>
          <p>Prepared for RELATS S.A.U. &mdash; Generated with Footprint Mappa Report Builder</p>
        </footer>
      </div>
    </main>
  );
}
