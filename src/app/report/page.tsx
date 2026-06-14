"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import { ArrowLeft, Brain, Loader2, Download, AlertCircle, Footprints, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useReportStore } from "@/lib/store";

const COLORS = ["#2563eb", "#059669", "#d97706", "#dc2626", "#7c3aed", "#0891b2"];

export default function ReportPage() {
  const router = useRouter();
  const data = useReportStore((state) => state.data);
  const insights = useReportStore((state) => state.insights);
  const setInsights = useReportStore((state) => state.setInsights);
  const clearData = useReportStore((state) => state.clearData);

  useEffect(() => {
    if (!data) {
      router.replace('/');
    }
  }, [data, router]);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [localInsights, setLocalInsights] = useState<{
    executiveSummary: string;
    comparativeAnalysis: string;
    conclusions: string;
    recommendations: string;
  } | null>(null);

  if (!data) {
    return (
      <main className="min-h-screen bg-neutral-50 p-8 flex items-center justify-center">
        <p className="text-neutral-500">Redirecting to upload...</p>
      </main>
    );
  }

  const scopeData = [
    { name: "Scope 1", value: Math.round(data.emissionsByScope.scope1) },
    { name: "Scope 2", value: Math.round(data.emissionsByScope.scope2) },
    { name: "Scope 3", value: Math.round(data.emissionsByScope.scope3) },
  ];

  const entityData = data.breakdownByEntity.map((e) => ({
    name: e.entity,
    emissions: Math.round(e.total),
  }));

  const categoryData = data.largestCategories.map((c) => ({
    name: c.category,
    emissions: Math.round(c.amount),
  }));

  const handleGenerateAI = async () => {
    setAiLoading(true);
    setAiError(null);

    try {
      const response = await fetch("/api/generate-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to generate insights");
      }

      setLocalInsights({
        executiveSummary: result.executiveSummary || "",
        comparativeAnalysis: result.comparativeAnalysis || "",
        conclusions: result.conclusions || "",
        recommendations: result.recommendations || "",
      });
      setInsights({
        executiveSummary: result.executiveSummary || "",
        comparativeAnalysis: result.comparativeAnalysis || "",
        conclusions: result.conclusions || "",
        recommendations: result.recommendations || "",
      });
    } catch (err: any) {
      setAiError(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const formatPct = (v: number) => ((v / data.totalCompanyEmissions) * 100).toFixed(1);
  const activeInsights = insights || localInsights;

  return (
    <main className="min-h-screen bg-neutral-50">
      <div className="max-w-5xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => router.push("/")}>
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { clearData(); router.push("/"); }}>
              <RotateCcw className="w-4 h-4 mr-1" /> New Report
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-md bg-[#041282] flex items-center justify-center">
              <Footprints className="w-4 h-4 text-white" />
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-[#041282]">Footprint Mappa</p>
              <p className="text-xs text-neutral-500">OCF Report — Preview</p>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-neutral-500">Total Emissions</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{Math.round(data.totalCompanyEmissions).toLocaleString()}</p>
              <p className="text-xs text-neutral-500">tCO₂e</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-neutral-500">Scope 1</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{Math.round(data.emissionsByScope.scope1).toLocaleString()}</p>
              <p className="text-xs text-neutral-500">{formatPct(data.emissionsByScope.scope1)}%</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-neutral-500">Scope 2</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{Math.round(data.emissionsByScope.scope2).toLocaleString()}</p>
              <p className="text-xs text-neutral-500">{formatPct(data.emissionsByScope.scope2)}%</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-neutral-500">Scope 3</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-blue-600">{Math.round(data.emissionsByScope.scope3).toLocaleString()}</p>
              <p className="text-xs text-blue-500">{formatPct(data.emissionsByScope.scope3)}%</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Scope Pie Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Emissions by Scope</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={scopeData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      dataKey="value"
                      label={({ name, value }) => `${name}: ${value.toLocaleString()}`}
                    >
                      {scopeData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => `${Number(v).toLocaleString()} tCO₂e`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Entity Bar Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Emissions by Entity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={entityData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => `${Number(v).toLocaleString()} tCO₂e`} />
                    <Bar dataKey="emissions" fill="#2563eb" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Top Categories */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top 5 Emission Categories</CardTitle>
            <CardDescription>Largest contributors within the value chain</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-20} textAnchor="end" height={60} />
                  <YAxis />
                  <Tooltip formatter={(v) => `${Number(v).toLocaleString()} tCO₂e`} />
                  <Bar dataKey="emissions" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* AI Insights */}
        <Card className={activeInsights ? "" : "border-dashed border-2"}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">AI-Generated Insights</CardTitle>
                <CardDescription>
                  {activeInsights
                    ? "Narrative generated from your data using AI"
                    : "Click the button to generate executive summary and analysis with AI"}
                </CardDescription>
              </div>
              <Button
                onClick={handleGenerateAI}
                disabled={aiLoading}
                variant={activeInsights ? "outline" : "default"}
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Brain className="w-4 h-4 mr-2" />
                    {activeInsights ? "Regenerate" : "Generate AI Insights"}
                  </>
                )}
              </Button>
            </div>
          </CardHeader>
          {aiError && (
            <CardContent className="pt-0">
              <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-600">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <p>{aiError}</p>
              </div>
            </CardContent>
          )}
          {activeInsights && (
            <CardContent className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-neutral-700 mb-1">Executive Summary</h3>
                <p className="text-sm text-neutral-600 leading-relaxed">{activeInsights.executiveSummary}</p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-neutral-700 mb-1">Comparative Analysis</h3>
                <p className="text-sm text-neutral-600 leading-relaxed">{activeInsights.comparativeAnalysis}</p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-neutral-700 mb-1">Recommendations</h3>
                <p className="text-sm text-neutral-600 leading-relaxed">{activeInsights.recommendations}</p>
              </div>
              {activeInsights.conclusions && (
                <div>
                  <h3 className="text-sm font-semibold text-neutral-700 mb-1">Conclusions</h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">{activeInsights.conclusions}</p>
                </div>
              )}
            </CardContent>
          )}
        </Card>

        {/* Footer Actions */}
        <div className="flex justify-end">
          <Button variant="outline" onClick={() => router.push('/report/print')}>
            <Download className="w-4 h-4 mr-2" />
            Export PDF
          </Button>
        </div>
      </div>
    </main>
  );
}
