"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud, FileText, AlertCircle, CheckCircle2, Footprints } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OcfAggregatedResults } from "@/types/ocf";
import { useReportStore } from "@/lib/store";

export default function Home() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const results = useReportStore((state) => state.data);
  const setResults = useReportStore((state) => state.setData);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFile(e.dataTransfer.files[0]);
      setError(null);
    }
  }, []);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to upload file");
      }

      setResults(data.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-neutral-50 p-8 flex items-center justify-center">
      <div className="max-w-2xl w-full space-y-8">
        <div className="text-center">
          <div className="inline-flex items-center justify-center gap-2 mb-3">
            <div className="w-10 h-10 rounded-lg bg-[#041282] flex items-center justify-center">
              <Footprints className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-[#041282]">
              Footprint Mappa
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-neutral-900">Carbon Footprint Report Builder</h1>
          <p className="text-neutral-500 mt-2">Organisational Carbon Footprint (OCF) Report Generator</p>
        </div>

        {!results ? (
          <Card>
            <CardHeader>
              <CardTitle>Upload OCF Data</CardTitle>
              <CardDescription>Drag and drop your CSV file to begin generating the report.</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                className={`relative border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                  isDragging ? "border-blue-500 bg-blue-50" : "border-neutral-200 hover:border-neutral-300"
                }`}
              >
                <div className="flex flex-col items-center gap-4">
                  <div className={`p-4 rounded-full ${isDragging ? "bg-blue-100 text-blue-600" : "bg-neutral-100 text-neutral-500"}`}>
                    <UploadCloud className="w-8 h-8" />
                  </div>
                  
                  {file ? (
                    <div className="flex items-center gap-2 text-sm font-medium text-neutral-700">
                      <FileText className="w-4 h-4 text-blue-500" />
                      {file.name}
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm font-medium text-neutral-700">Drag & drop your CSV file here</p>
                      <p className="text-xs text-neutral-500 mt-1">or click to browse</p>
                    </div>
                  )}

                  <input
                    type="file"
                    accept=".csv"
                    onChange={onFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    title="Upload CSV"
                  />
                </div>
              </div>

              {error && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2 text-sm text-red-600">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <div className="mt-6 flex justify-end">
                <Button 
                  onClick={handleUpload} 
                  disabled={!file || isLoading}
                  className="w-full sm:w-auto"
                >
                  {isLoading ? "Processing..." : "Process Data"}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-500" />
                Data Processed Successfully
              </CardTitle>
              <CardDescription>
                We have analyzed the footprint for {results.breakdownByEntity.length} entities.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 bg-neutral-50 rounded-lg border">
                  <p className="text-xs font-medium text-neutral-500 uppercase">Total Emissions</p>
                  <p className="text-2xl font-bold mt-1">{Math.round(results.totalCompanyEmissions).toLocaleString()} <span className="text-sm font-normal text-neutral-500">tCO₂e</span></p>
                </div>
                <div className="p-4 bg-neutral-50 rounded-lg border">
                  <p className="text-xs font-medium text-neutral-500 uppercase">Scope 1 & 2</p>
                  <p className="text-2xl font-bold mt-1">
                    {Math.round(results.emissionsByScope.scope1 + results.emissionsByScope.scope2).toLocaleString()} 
                    <span className="text-sm font-normal text-neutral-500"> tCO₂e</span>
                  </p>
                </div>
                <div className="p-4 bg-neutral-50 rounded-lg border">
                  <p className="text-xs font-medium text-neutral-500 uppercase">Scope 3</p>
                  <p className="text-2xl font-bold mt-1 text-blue-600">
                    {Math.round(results.emissionsByScope.scope3).toLocaleString()} 
                    <span className="text-sm font-normal text-blue-500"> tCO₂e</span>
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => router.push('/report')}>
                  Continue to Report Preview
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}