import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type {
  AppError,
  AppStep,
  RejectedEvidenceEntry,
  VerifiedAnalysisItem,
} from './types/analysis';
import type { BriefSection, GeneratedBrief } from './types/brief';
import type { ClientQuestion } from './types/question';
import type { ClarificationAnswer, ClarificationQuestion } from './types/clarification';
import { buildProjectBrief, countBriefSections } from './lib/brief-builder';
import { calculateReadiness } from './lib/readiness';
import { generateClientQuestions } from './lib/question-ranker';
import {
  buildSkippedAnswer,
  buildUnknownAnswer,
  evaluateClarificationAnswer,
  mergeAnalysisWithClarifications,
} from './lib/clarification';
import {
  AnalysisApiError,
  fetchClarificationQuestions,
  fetchServerConfig,
  runFullAnalysisPipeline,
} from './lib/gemini';
import type { PresetEvaluationResult } from './lib/presets';
import { Layout } from './components/Layout';
import { TrustPanel } from './components/TrustPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './components/AuthProvider';
import { LoginPage } from './components/LoginPage';
import { WorkspaceView } from './features/workspace/WorkspaceView';
import { AnalysisView } from './features/analysis/AnalysisView';
import { ClarificationView } from './features/clarification/ClarificationView';
import { BriefView } from './features/brief/BriefView';
import { QuestionsView } from './features/questions/QuestionsView';
import { TestSuiteView } from './features/test-suite/TestSuiteView';

function BriefReadyApp() {
  const { user, authReady, isSigningIn, authError, signInWithGoogle, signOutUser } = useAuth();
  const [activeStep, setActiveStep] = useState<AppStep>('workspace');
  const [modelName, setModelName] = useState<string>('gemini-helium');
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  // Core session-only in-memory state
  const [requestText, setRequestText] = useState('');
  const [items, setItems] = useState<VerifiedAnalysisItem[]>([]);
  const [rejected, setRejected] = useState<RejectedEvidenceEntry[]>([]);
  const [brief, setBrief] = useState<GeneratedBrief | null>(null);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);
  const [languageNote, setLanguageNote] = useState<string | null>(null);
  const [emptyNotice, setEmptyNotice] = useState<string | null>(null);
  const [stillRejectedAfterRetry, setStillRejectedAfterRetry] = useState(false);
  const [hasAnalysis, setHasAnalysis] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Preparing analysis...');
  const [error, setError] = useState<AppError | null>(null);
  const [freelancerPhone, setFreelancerPhone] = useState('');

  // Clarification Studio session-only state
  const [clarificationQuestions, setClarificationQuestions] = useState<ClarificationQuestion[]>([]);
  const [clarificationAnswers, setClarificationAnswers] = useState<Record<string, ClarificationAnswer>>({});
  const [clarificationLoading, setClarificationLoading] = useState(false);
  const [clarificationError, setClarificationError] = useState<AppError | null>(null);
  const [hasRegeneratedClarification, setHasRegeneratedClarification] = useState(false);

  const [testResults, setTestResults] = useState<Record<string, PresetEvaluationResult>>({});

  useEffect(() => {
    fetchServerConfig().then((cfg) => setModelName(cfg.model));
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeStep]);

  const clarificationAnswersList = Object.values(clarificationAnswers);
  const mergedItems = mergeAnalysisWithClarifications(items, clarificationAnswersList, requestText);
  const readiness = calculateReadiness(items);
  const activeBrief =
    brief ?? buildProjectBrief(mergedItems, clarificationAnswersList, clarificationQuestions);

  const handleAnalyse = async (textToAnalyse: string) => {
    setError(null);
    setIsLoading(true);
    setLoadingMessage('Connecting to analysis service...');
    setActiveStep('analysis');

    try {
      const result = await runFullAnalysisPipeline(textToAnalyse, {
        onStatusChange: (msg) => setLoadingMessage(msg),
      });

      setModelName(result.modelName);
      setItems(result.items);
      setRejected(result.rejected);
      setBrief(result.brief);
      setQuestions(result.questions);
      setLanguageNote(result.languageNote);
      setEmptyNotice(result.emptyNotice);
      setStillRejectedAfterRetry(result.stillRejectedAfterRetry);
      setClarificationQuestions([]);
      setClarificationAnswers({});
      setClarificationError(null);
      setHasRegeneratedClarification(false);
      setHasAnalysis(true);
    } catch (err) {
      const appErr: AppError =
        err instanceof AnalysisApiError
          ? err.appError
          : {
              code: 'api_error',
              title: 'Unexpected error',
              message: 'Something went wrong during analysis. Please retry.',
              retryable: true,
            };
      setError(appErr);
      setActiveStep('workspace');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearAll = () => {
    setRequestText('');
    setItems([]);
    setRejected([]);
    setBrief(null);
    setQuestions([]);
    setLanguageNote(null);
    setEmptyNotice(null);
    setStillRejectedAfterRetry(false);
    setHasAnalysis(false);
    setError(null);
    setFreelancerPhone('');
    setClarificationQuestions([]);
    setClarificationAnswers({});
    setClarificationError(null);
    setHasRegeneratedClarification(false);
    setActiveStep('workspace');
  };

  const rebuildBriefWithClarifications = (
    nextBaseItems: VerifiedAnalysisItem[],
    nextAnswers: Record<string, ClarificationAnswer>,
    nextQuestions: ClarificationQuestion[]
  ) => {
    const answerList = Object.values(nextAnswers);
    const nextMerged = mergeAnalysisWithClarifications(nextBaseItems, answerList, requestText);
    setBrief((prevBrief) => {
      if (!prevBrief) return buildProjectBrief(nextMerged, answerList, nextQuestions);
      const anyEdited = prevBrief.sections.some((s) => s.userEdited);
      return anyEdited ? prevBrief : buildProjectBrief(nextMerged, answerList, nextQuestions);
    });
  };

  const handleGenerateClarification = async (mode: 'initial' | 'regenerate_unanswered') => {
    setClarificationError(null);
    setClarificationLoading(true);
    try {
      const answeredQuestions = clarificationQuestions.filter((q) => Boolean(clarificationAnswers[q.id]));
      const excludeTexts =
        mode === 'regenerate_unanswered' ? answeredQuestions.map((q) => q.question) : [];

      const res = await fetchClarificationQuestions(requestText, items, excludeTexts);
      setModelName(res.model);

      if (mode === 'regenerate_unanswered') {
        const remainingSlots = Math.max(0, 7 - answeredQuestions.length);
        const replacements = res.questions.slice(0, remainingSlots);
        const mergedQuestions = [...answeredQuestions, ...replacements];
        setClarificationQuestions(mergedQuestions);
        setHasRegeneratedClarification(true);
        rebuildBriefWithClarifications(items, clarificationAnswers, mergedQuestions);
      } else {
        setClarificationQuestions(res.questions);
        rebuildBriefWithClarifications(items, clarificationAnswers, res.questions);
      }
    } catch (err) {
      setClarificationError(
        err instanceof AnalysisApiError
          ? err.appError
          : {
              code: 'api_error',
              title: 'Question generation failed',
              message: 'Could not generate clarification questions right now. Please retry.',
              retryable: true,
            }
      );
    } finally {
      setClarificationLoading(false);
    }
  };

  const handleOpenClarification = () => {
    setActiveStep('clarification');
    if (clarificationQuestions.length === 0 && !clarificationLoading) {
      void handleGenerateClarification('initial');
    }
  };

  const handleSaveClarificationAnswer = (params: {
    question: ClarificationQuestion;
    answerText: string;
    clientQuoteRaw: string;
  }) => {
    const existingVerifiedCount = Object.values(clarificationAnswers).filter(
      (a) => a.question_id !== params.question.id && a.verification_status === 'verified'
    ).length;
    const prevAnswer = clarificationAnswers[params.question.id];
    const seqNum =
      prevAnswer?.clarified_item_id && /^clarified_(\d+)$/.test(prevAnswer.clarified_item_id)
        ? Number(prevAnswer.clarified_item_id.replace('clarified_', ''))
        : existingVerifiedCount + 1;

    const linkedItem = items.find((i) => i.id === params.question.linked_item_id);
    const evaluated = evaluateClarificationAnswer({
      originalRequest: requestText,
      question: params.question,
      linkedItem,
      answerText: params.answerText,
      clientQuoteRaw: params.clientQuoteRaw,
      clarifiedSequenceNumber: seqNum,
    });

    const nextAnswers = {
      ...clarificationAnswers,
      [params.question.id]: evaluated.answer,
    };
    setClarificationAnswers(nextAnswers);
    rebuildBriefWithClarifications(items, nextAnswers, clarificationQuestions);
  };

  const handleMarkClarificationUnknown = (question: ClarificationQuestion) => {
    const nextAnswers = {
      ...clarificationAnswers,
      [question.id]: buildUnknownAnswer(question),
    };
    setClarificationAnswers(nextAnswers);
    rebuildBriefWithClarifications(items, nextAnswers, clarificationQuestions);
  };

  const handleSkipClarificationQuestion = (question: ClarificationQuestion) => {
    const nextAnswers = {
      ...clarificationAnswers,
      [question.id]: buildSkippedAnswer(question),
    };
    setClarificationAnswers(nextAnswers);
    rebuildBriefWithClarifications(items, nextAnswers, clarificationQuestions);
  };

  const handleUpdateAnalysisItem = (updated: VerifiedAnalysisItem) => {
    setItems((prev) => {
      const next = prev.map((it) => (it.id === updated.id ? updated : it));
      rebuildBriefWithClarifications(next, clarificationAnswers, clarificationQuestions);
      return next;
    });
  };

  const handleUpdateBriefSection = (key: BriefSection['key'], newContent: string) => {
    setBrief((prev) => {
      const base = prev ?? buildProjectBrief(items);
      const nextSections = base.sections.map((s) =>
        s.key === key ? { ...s, content: newContent, userEdited: true } : s
      );
      return {
        ...base,
        sections: nextSections,
        counts: countBriefSections(nextSections),
      };
    });
  };

  const handleResetBrief = () => {
    setBrief(buildProjectBrief(mergedItems, clarificationAnswersList, clarificationQuestions));
  };

  const handleAddQuestion = (newQ: Omit<ClientQuestion, 'id'>) => {
    const id = `q-custom-${Date.now()}`;
    setQuestions((prev) => [...prev, { ...newQ, id }]);
  };

  const handleUpdateQuestion = (updated: ClientQuestion) => {
    setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
  };

  const handleDeleteQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleRegenerateQuestions = () => {
    setQuestions(generateClientQuestions(mergedItems));
  };

  const handleSaveTestResult = (presetId: string, result: PresetEvaluationResult) => {
    setTestResults((prev) => ({ ...prev, [presetId]: result }));
  };

  const handleLoadIntoWorkspace = (text: string) => {
    setRequestText(text);
    setError(null);
    setActiveStep('workspace');
  };

  const handleSignOut = async () => {
    await signOutUser();
    handleClearAll();
    setTestResults({});
  };

  const handleStepSelect = (step: AppStep) => {
    if (step === 'clarification') {
      handleOpenClarification();
    } else {
      setActiveStep(step);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-surface-page px-4 text-ink-primary">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-brand-700" aria-hidden="true" />
          <p className="text-sm font-medium text-ink-secondary">Checking your session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        modelName={modelName}
        isSigningIn={isSigningIn}
        error={authError}
        onSignIn={signInWithGoogle}
      />
    );
  }

  return (
    <>
      <Layout
        activeStep={activeStep}
        hasAnalysis={hasAnalysis || isLoading}
        modelName={modelName}
        userDisplayName={user.displayName}
        userEmail={user.email}
        onSelectStep={handleStepSelect}
        onOpenHowItWorks={() => setHowItWorksOpen(true)}
        onSignOut={handleSignOut}
      >
        {activeStep === 'workspace' && (
          <WorkspaceView
            requestText={requestText}
            error={error}
            hasExistingAnalysis={hasAnalysis}
            onChangeText={setRequestText}
            onAnalyse={handleAnalyse}
            onClearAll={handleClearAll}
            onDismissError={() => setError(null)}
            onOpenHowItWorks={() => setHowItWorksOpen(true)}
            onGoToAnalysis={() => setActiveStep('analysis')}
          />
        )}

        {activeStep === 'analysis' && (
          <AnalysisView
            requestText={requestText}
            items={items}
            rejected={rejected}
            readiness={readiness}
            languageNote={languageNote}
            emptyNotice={emptyNotice}
            stillRejectedAfterRetry={stillRejectedAfterRetry}
            isLoading={isLoading}
            loadingMessage={loadingMessage}
            onUpdateItem={handleUpdateAnalysisItem}
            onBackToWorkspace={() => setActiveStep('workspace')}
            onGoToBrief={handleOpenClarification}
          />
        )}

        {activeStep === 'clarification' && (
          <ClarificationView
            items={items}
            questions={clarificationQuestions}
            answersByQuestionId={clarificationAnswers}
            isLoading={clarificationLoading}
            error={clarificationError}
            hasRegeneratedOnce={hasRegeneratedClarification}
            onGenerate={handleGenerateClarification}
            onSaveAnswer={handleSaveClarificationAnswer}
            onMarkUnknown={handleMarkClarificationUnknown}
            onSkipQuestion={handleSkipClarificationQuestion}
            onBackToAnalysis={() => setActiveStep('analysis')}
            onGoToBrief={() => setActiveStep('brief')}
          />
        )}

        {activeStep === 'brief' && (
          <BriefView
            requestText={requestText}
            items={mergedItems}
            rejected={rejected}
            readiness={readiness}
            brief={activeBrief}
            questions={questions}
            languageNote={languageNote}
            modelName={modelName}
            freelancerPhone={freelancerPhone}
            onChangeFreelancerPhone={setFreelancerPhone}
            onUpdateSection={handleUpdateBriefSection}
            onResetBrief={handleResetBrief}
            onBackToAnalysis={() => setActiveStep('clarification')}
            onGoToQuestions={() => setActiveStep('questions')}
          />
        )}

        {activeStep === 'questions' && (
          <QuestionsView
            questions={questions}
            items={mergedItems}
            freelancerPhone={freelancerPhone}
            onChangeFreelancerPhone={setFreelancerPhone}
            onAddQuestion={handleAddQuestion}
            onUpdateQuestion={handleUpdateQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onRegenerateQuestions={handleRegenerateQuestions}
            onBackToBrief={() => setActiveStep('brief')}
          />
        )}

        {activeStep === 'test-suite' && (
          <TestSuiteView
            modelName={modelName}
            results={testResults}
            onSaveResult={handleSaveTestResult}
            onModelDetected={setModelName}
            onLoadIntoWorkspace={handleLoadIntoWorkspace}
          />
        )}
      </Layout>

      <TrustPanel open={howItWorksOpen} onClose={() => setHowItWorksOpen(false)} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BriefReadyApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
