export interface YouTubeMetadata {
  title: string;
  description: string;
  keywords: string;
}

export interface ProductAnalysis {
  product: string;
  matchLevel: '高' | '中' | '低' | '无';
  reason: string;
}

export interface CTAStyle {
  style: string; // e.g., "Natural", "Feature-driven", "Pain-point"
  content: string;
  translation: string;
}

export interface AnalysisResult {
  title: string;
  description: string;
  keywords: string;
  transcript?: string;
  hasTranscript: boolean;
  detectedLanguage: string;
  themeSummary: string;
  productAnalyses: ProductAnalysis[];
  recommendedProduct: string;
  ctaLanguage: string;
  ctas: CTAStyle[];
  recommendationReason: string;
}

export type AnalysisStatus = 'pending' | 'processing' | 'completed' | 'error' | 'review';

export interface VideoEntry {
  id: string;
  input: YouTubeMetadata;
  result: AnalysisResult | null;
  status: AnalysisStatus;
  error?: string;
}
