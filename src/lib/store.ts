import { create } from 'zustand';
import { OcfAggregatedResults } from '@/types/ocf';

interface ReportStore {
  data: OcfAggregatedResults | null;
  insights: {
    executiveSummary: string;
    comparativeAnalysis: string;
    conclusions: string;
    recommendations: string;
  } | null;
  setData: (data: OcfAggregatedResults) => void;
  setInsights: (insights: {
    executiveSummary: string;
    comparativeAnalysis: string;
    conclusions: string;
    recommendations: string;
  }) => void;
  clearData: () => void;
}

export const useReportStore = create<ReportStore>((set) => ({
  data: null,
  insights: null,
  setData: (data) => set({ data, insights: null }),
  setInsights: (insights) => set({ insights }),
  clearData: () => set({ data: null, insights: null }),
}));