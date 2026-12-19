export interface BriefSection {
  number: number;
  key:
    | 'overview'
    | 'goals'
    | 'audience'
    | 'deliverables'
    | 'features'
    | 'content'
    | 'design'
    | 'technical'
    | 'timeline'
    | 'budget'
    | 'success'
    | 'risks';
  title: string;
  content: string;
  evidenceIds: string[];
  userEdited?: boolean;
}

export interface OutstandingDecision {
  itemId: string;
  category: 'Unclear' | 'Missing' | 'Conflict' | 'Risk' | 'Human note';
  title: string;
  whyItMatters: string;
  sourceLabel?: string;
}

export interface ClarificationNoteEntry {
  answerId: string;
  questionId: string;
  linkedItemId: string;
  questionText: string;
  noteText: string;
  verificationStatus: 'rejected' | 'no_quote';
  rejectionReason?: string | null;
}

export interface BriefCounts {
  total: number;
  filled: number;
  toBeConfirmed: number;
}

export interface GeneratedBrief {
  sections: BriefSection[];
  counts: BriefCounts;
  outstandingDecisions: OutstandingDecision[];
  clarificationNotes?: ClarificationNoteEntry[];
}
