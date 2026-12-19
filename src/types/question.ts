export type QuestionPriority = 'High' | 'Medium' | 'Low';

export type QuestionSourceCategory = 'Missing' | 'Unclear' | 'Conflict';

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  text: string;
  linkedItemId: string;
  linkedCategory: QuestionSourceCategory;
  linkedTitle: string;
  userEdited?: boolean;
  isCustom?: boolean;
}
