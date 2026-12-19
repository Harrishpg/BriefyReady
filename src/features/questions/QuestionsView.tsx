import { useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Mail,
  Check,
  Phone,
  RefreshCw,
  X,
} from 'lucide-react';
import type { VerifiedAnalysisItem } from '../../types/analysis';
import type {
  ClientQuestion,
  QuestionPriority,
  QuestionSourceCategory,
} from '../../types/question';
import { formatQuestionsAsEmail } from '../../lib/question-ranker';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';

interface QuestionsViewProps {
  questions: ClientQuestion[];
  items: VerifiedAnalysisItem[];
  freelancerPhone: string;
  onChangeFreelancerPhone: (phone: string) => void;
  onAddQuestion: (q: Omit<ClientQuestion, 'id'>) => void;
  onUpdateQuestion: (updated: ClientQuestion) => void;
  onDeleteQuestion: (id: string) => void;
  onRegenerateQuestions: () => void;
  onBackToBrief: () => void;
}

type PriorityFilter = 'All' | QuestionPriority;

const PRIORITY_TEXT_STYLE: Record<QuestionPriority, string> = {
  High: 'text-red-800 font-semibold',
  Medium: 'text-amber-800 font-semibold',
  Low: 'text-teal-800 font-semibold',
};

export function QuestionsView({
  questions,
  items,
  freelancerPhone,
  onChangeFreelancerPhone,
  onAddQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onRegenerateQuestions,
  onBackToBrief,
}: QuestionsViewProps) {
  const [filter, setFilter] = useState<PriorityFilter>('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftPriority, setDraftPriority] = useState<QuestionPriority>('High');

  const [adding, setAdding] = useState(false);
  const [newText, setNewText] = useState('');
  const [newPriority, setNewPriority] = useState<QuestionPriority>('High');
  const [newLinkedId, setNewLinkedId] = useState('');
  const [newFormError, setNewFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ClientQuestion | null>(null);
  const [regenConfirmOpen, setRegenConfirmOpen] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'all' | 'email' | null>(null);
  const [showEmailPreview, setShowEmailPreview] = useState(false);

  const linkableItems = items.filter(
    (i) => i.category === 'Missing' || i.category === 'Unclear' || i.category === 'Conflict'
  );

  const filteredQuestions =
    filter === 'All' ? questions : questions.filter((q) => q.priority === filter);

  const counts = {
    All: questions.length,
    High: questions.filter((q) => q.priority === 'High').length,
    Medium: questions.filter((q) => q.priority === 'Medium').length,
    Low: questions.filter((q) => q.priority === 'Low').length,
  };

  const emailText = formatQuestionsAsEmail(questions, undefined, freelancerPhone);

  const handleCopyAll = async () => {
    const text = questions
      .map((q, idx) => `${idx + 1}. [${q.priority}] ${q.text}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode('all');
      setTimeout(() => setCopiedMode(null), 2200);
    } catch {
      // ignore clipboard errors gracefully
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(emailText);
      setCopiedMode('email');
      setTimeout(() => setCopiedMode(null), 2200);
    } catch {
      setShowEmailPreview(true);
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newText.trim();
    if (!clean) {
      setNewFormError('Please enter a question before saving.');
      return;
    }
    const linked = linkableItems.find((i) => i.id === newLinkedId);
    onAddQuestion({
      priority: newPriority,
      text: clean,
      linkedItemId: linked?.id ?? 'custom',
      linkedCategory: (linked?.category as QuestionSourceCategory) ?? 'Missing',
      linkedTitle: linked?.title ?? 'Custom question',
      isCustom: true,
    });
    setNewText('');
    setNewPriority('High');
    setNewLinkedId('');
    setNewFormError(null);
    setAdding(false);
  };

  const startEdit = (q: ClientQuestion) => {
    setEditingId(q.id);
    setDraftText(q.text);
    setDraftPriority(q.priority);
  };

  const saveEdit = (q: ClientQuestion) => {
    const clean = draftText.trim();
    if (!clean) return;
    onUpdateQuestion({
      ...q,
      text: clean,
      priority: draftPriority,
      userEdited: true,
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Prioritised client questions
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Short, polite, jargon-free questions derived strictly from Missing, Unclear, and Conflict items.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyAll}
            disabled={questions.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            {copiedMode === 'all' ? (
              <>
                <Check className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>Copied list</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy All</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyEmail}
            disabled={questions.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            {copiedMode === 'email' ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Email copied</span>
              </>
            ) : (
              <>
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>Copy as email to client</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Filter & toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter questions by priority"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start overflow-x-auto max-w-full"
        >
          {(['All', 'High', 'Medium', 'Low'] as PriorityFilter[]).map((level) => {
            const active = filter === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setFilter(level)}
                aria-pressed={active}
                className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level} ({counts[level]})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowEmailPreview((v) => !v)}
            className="min-h-[44px] rounded-lg px-3 py-2 text-sm font-medium text-teal-800 hover:bg-teal-50 transition-colors cursor-pointer"
          >
            {showEmailPreview ? 'Hide email preview' : 'Preview email'}
          </button>

          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add question</span>
          </button>

          <button
            type="button"
            onClick={() => setRegenConfirmOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Regenerate</span>
          </button>
        </div>
      </div>

      {/* Freelancer contact number (optional) */}
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <label
            htmlFor="questions-freelancer-phone"
            className="flex items-center gap-1.5 text-sm font-medium text-slate-900"
          >
            <Phone className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Freelancer contact number (optional)</span>
          </label>
          <p id="questions-freelancer-phone-hint" className="text-xs text-slate-500">
            Added to the signature when you copy or preview the email (session-only).
          </p>
        </div>
        <input
          id="questions-freelancer-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={freelancerPhone}
          onChange={(e) => onChangeFreelancerPhone(e.target.value)}
          placeholder="e.g. +91 98765 43210"
          aria-describedby="questions-freelancer-phone-hint"
          className="min-h-[44px] w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700"
        />
      </div>

      {/* Email preview panel */}
      {showEmailPreview && questions.length > 0 && (
        <section
          aria-label="Client email preview"
          className="rounded-xl border border-teal-200 bg-teal-50/40 p-5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-teal-900">Ready-to-send email preview</h2>
            <button
              type="button"
              onClick={() => setShowEmailPreview(false)}
              aria-label="Close email preview"
              className="text-xs font-medium text-teal-800 hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>
          <pre className="whitespace-pre-wrap rounded-lg border border-teal-200 bg-white p-4 font-sans text-sm leading-relaxed text-slate-800">
            {emailText}
          </pre>
        </section>
      )}

      {/* Add question form */}
      {adding && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">Add a client question</h2>
          <div>
            <label htmlFor="new-question-text" className="block text-xs font-medium text-slate-700">
              Question text
            </label>
            <input
              id="new-question-text"
              type="text"
              value={newText}
              onChange={(e) => {
                setNewText(e.target.value);
                if (newFormError) setNewFormError(null);
              }}
              placeholder="For example: Do you already have a logo and brand colours?"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700"
            />
            {newFormError && <p className="mt-1 text-xs font-medium text-red-700">{newFormError}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-question-priority" className="block text-xs font-medium text-slate-700">
                Priority
              </label>
              <select
                id="new-question-priority"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as QuestionPriority)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700"
              >
                <option value="High">High — blocks scoping or delivery</option>
                <option value="Medium">Medium — affects quality or effort</option>
                <option value="Low">Low — useful clarification</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-question-linked" className="block text-xs font-medium text-slate-700">
                Link to analysis item (optional)
              </label>
              <select
                id="new-question-linked"
                value={newLinkedId}
                onChange={(e) => setNewLinkedId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700"
              >
                <option value="">None (general clarification)</option>
                {linkableItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    [{item.category}] {item.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 cursor-pointer"
            >
              Add question
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setNewFormError(null);
              }}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Questions list */}
      {filteredQuestions.length === 0 ? (
        <EmptyState
          title="No questions in this view"
          description={
            filter === 'All'
              ? 'No unresolved Missing, Unclear, or Conflict items generated questions yet. You can add a custom question above.'
              : `There are no ${filter.toLowerCase()}-priority questions right now.`
          }
          actionLabel={filter !== 'All' ? 'Show all questions' : undefined}
          onAction={filter !== 'All' ? () => setFilter('All') : undefined}
        />
      ) : (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {filteredQuestions.map((q) => {
            const isEditing = editingId === q.id;
            return (
              <li key={q.id} className="p-5 space-y-2.5">
                {isEditing ? (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor={`edit-q-${q.id}`} className="block text-xs font-medium text-slate-700">
                        Question text
                      </label>
                      <textarea
                        id={`edit-q-${q.id}`}
                        rows={2}
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        aria-label="Priority"
                        value={draftPriority}
                        onChange={(e) => setDraftPriority(e.target.value as QuestionPriority)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700"
                      >
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => saveEdit(q)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 cursor-pointer"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={PRIORITY_TEXT_STYLE[q.priority]}>
                          {q.priority} priority
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-600">{q.linkedCategory}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono text-slate-500">Item {q.linkedItemId}</span>
                        {q.userEdited && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-500">Edited</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(q)}
                          aria-label={`Edit question: ${q.text}`}
                          className="flex min-h-[38px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(q)}
                          aria-label={`Delete question: ${q.text}`}
                          className="flex min-h-[38px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>

                    <p className="text-[15px] leading-relaxed text-slate-900">{q.text}</p>
                    <p className="text-xs text-slate-500">Linked topic: {q.linkedTitle}</p>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex justify-start border-t border-slate-200 pt-6">
        <button
          type="button"
          onClick={onBackToBrief}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to Project Brief</span>
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this question?"
        description={deleteTarget ? `Remove "${deleteTarget.text}" from your client questions list?` : ''}
        confirmLabel="Delete question"
        destructive
        onConfirm={() => {
          if (deleteTarget) onDeleteQuestion(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={regenConfirmOpen}
        title="Regenerate questions?"
        description="This will replace your current question list (including any custom edits) with a fresh prioritised list derived from the current analysis."
        confirmLabel="Regenerate"
        destructive
        onConfirm={() => {
          setRegenConfirmOpen(false);
          onRegenerateQuestions();
        }}
        onCancel={() => setRegenConfirmOpen(false)}
      />
    </div>
  );
}
