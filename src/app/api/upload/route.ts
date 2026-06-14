import { NextResponse } from "next/server";
import Papa from "papaparse";
import { z } from "zod";
import { OcfRowSchema } from "@/types/ocf";
import { calculateOcf } from "@/lib/ocf/calculator";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const text = await file.text();
    
    // Parse CSV
    const parsed = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true, // converts numbers automatically
    });

    if (parsed.errors.length > 0) {
      return NextResponse.json({ error: "Error parsing CSV", details: parsed.errors }, { status: 400 });
    }

    // Validate rows
    const rows = parsed.data;
    const validationResult = z.array(OcfRowSchema).safeParse(rows);

    if (!validationResult.success) {
      return NextResponse.json({ 
        error: "Validation failed. Ensure CSV matches OCF format.", 
        details: validationResult.error.format() 
      }, { status: 400 });
    }

    // Calculate aggregated results
    const aggregatedResults = calculateOcf(validationResult.data);

    return NextResponse.json({ 
      success: true, 
      data: { ...aggregatedResults, reportYear: new Date().getFullYear() }
    });

  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}