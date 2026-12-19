export type AnalysisCategory = 'Confirmed' | 'Unclear' | 'Missing' | 'Conflict' | 'Risk';

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export type VerificationStatus = 'verified' | 'rejected' | 'not_required';

export interface RawAnalysisItem {
  id: string;
  category: AnalysisCategory;
  title: string;
  quote: string | null;
  quote_secondary: string | null;
  interpretation: string;
  why_it_matters: string;
  confidence: ConfidenceLevel;
}

export interface RawGeminiAnalysisResponse {
  language_note: string | null;
  items: RawAnalysisItem[];
}

export interface CharRange {
  start: number;
  end: number;
}

export interface VerifiedAnalysisItem {
  id: string;
  category: AnalysisCategory;
  originalCategory: AnalysisCategory;
  title: string;
  quote: string | null;
  quote_secondary: string | null;
  interpretation: string;
  why_it_matters: string;
  confidence: ConfidenceLevel;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  primaryRange: CharRange | null;
  secondaryRange: CharRange | null;
  userEdited?: boolean;
}

export interface RejectedEvidenceEntry {
  itemId: string;
  title: string;
  originalCategory: AnalysisCategory;
  originalClaim: string;
  failedQuote: string | null;
  failedQuoteSecondary: string | null;
  reason: string;
}

export interface VerificationResult {
  items: VerifiedAnalysisItem[];
  rejected: RejectedEvidenceEntry[];
  verifiedCount: number;
  rejectedCount: number;
}

export interface CategoryCounts {
  Confirmed: number;
  Unclear: number;
  Missing: number;
  Conflict: number;
  Risk: number;
}

export interface ReadinessSummary {
  score: number;
  counts: CategoryCounts;
  formula: string;
}

export type AppStep = 'workspace' | 'analysis' | 'clarification' | 'brief' | 'questions' | 'test-suite';

export type AppErrorCode =
  | 'empty_input'
  | 'over_limit'
  | 'network_error'
  | 'api_error'
  | 'missing_key'
  | 'invalid_json'
  | 'schema_invalid'
  | 'rate_limit'
  | 'unauthenticated'
  | 'pdf_font_error';

export interface AppError {
  code: AppErrorCode;
  title: string;
  message: string;
  retryable: boolean;
}
