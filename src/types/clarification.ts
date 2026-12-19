export type ClarificationPriority = 'High' | 'Medium' | 'Low';

export type ClarificationTopic =
  | 'pages'
  | 'features'
  | 'content'
  | 'design'
  | 'technical'
  | 'timeline'
  | 'budget'
  | 'success'
  | 'scope';

export interface ClarificationQuestion {
  id: string;
  linked_item_id: string;
  question: string;
  why_it_matters: string;
  priority: ClarificationPriority;
  suggested_topic: ClarificationTopic;
}

export type ClarificationVerificationStatus = 'verified' | 'rejected' | 'no_quote';

export type ClarificationAnswerSource = 'verified_client_quote' | 'human_note' | 'skipped';

export interface ClarificationAnswer {
  id: string;
  question_id: string;
  linked_item_id: string;
  answer: string;
  client_quote: string | null;
  verification_status: ClarificationVerificationStatus;
  source: ClarificationAnswerSource;
  created_at: string;
  rejection_reason?: string | null;
  verified_range?: { start: number; end: number } | null;
  clarified_item_id?: string | null;
}

export interface ClarificationSummaryCounts {
  total: number;
  verifiedQuotes: number;
  humanNotes: number;
  skipped: number;
  unanswered: number;
}
