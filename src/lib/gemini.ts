import type {
  AppError,
  RawGeminiAnalysisResponse,
  ReadinessSummary,
  RejectedEvidenceEntry,
  VerifiedAnalysisItem,
} from '../types/analysis';
import type { GeneratedBrief } from '../types/brief';
import type { ClientQuestion } from '../types/question';
import { buildProjectBrief } from './brief-builder';
import { generateClientQuestions } from './question-ranker';
import { calculateReadiness } from './readiness';
import {
  GIBBERISH_FRIENDLY_MESSAGE,
  detectTamilOrMixedLanguage,
  isLikelyNonProjectText,
  validateGeminiResponse,
  validateRequestInput,
} from './validation';
import { verifyAnalysisItems } from './verifier';
import { getAuthIdToken } from './firebase';

export interface PipelineSuccessResult {
  requestText: string;
  modelName: string;
  items: VerifiedAnalysisItem[];
  rejected: RejectedEvidenceEntry[];
  readiness: ReadinessSummary;
  brief: GeneratedBrief;
  questions: ClientQuestion[];
  languageNote: string | null;
  emptyNotice: string | null;
  retriedVerification: boolean;
  stillRejectedAfterRetry: boolean;
}

export class AnalysisApiError extends Error {
  readonly appError: AppError;

  constructor(appError: AppError) {
    super(appError.message);
    this.name = 'AnalysisApiError';
    this.appError = appError;
  }
}

export async function fetchServerConfig(): Promise<{ model: string }> {
  try {
    const res = await fetch('/api/config');
    if (!res.ok) return { model: 'gemini-helium' };
    const data = (await res.json()) as { model?: string };
    return { model: typeof data.model === 'string' && data.model.trim() ? data.model.trim() : 'gemini-helium' };
  } catch {
    return { model: 'gemini-helium' };
  }
}

const CLIENT_TIMEOUT_MS = 45000;

async function callAnalyseEndpoint(
  requestText: string,
  retryFeedback?: {
    rejectedItems: Array<{
      id: string;
      title: string;
      quote: string | null;
      quote_secondary: string | null;
      reason: string;
    }>;
  }
): Promise<{ model: string; raw: RawGeminiAnalysisResponse }> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  const token = await getAuthIdToken();
  if (!token) {
    throw new AnalysisApiError({
      code: 'unauthenticated',
      title: 'Sign-in required',
      message: 'Please sign in with Google to analyse client requests.',
      retryable: false,
    });
  }

  let response: Response;
  try {
    response = await fetch('/api/analyse', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ requestText, retryFeedback }),
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    throw new AnalysisApiError({
      code: 'network_error',
      title: isAbort ? 'Request timed out' : 'Connection error',
      message: isAbort
        ? 'The analysis took longer than 45 seconds and timed out. Your original text is safe — please retry.'
        : 'We could not reach the analysis service. Please check your connection and retry.',
      retryable: true,
    });
  } finally {
    window.clearTimeout(timeoutId);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AnalysisApiError({
      code: 'invalid_json',
      title: 'Unexpected response format',
      message: 'The analysis service returned an unreadable response. Please retry.',
      retryable: true,
    });
  }

  if (!response.ok) {
    const errPayload = body as { errorCode?: AppError['code']; message?: string; retryable?: boolean };
    const code = errPayload?.errorCode ?? 'api_error';
    const message =
      errPayload?.message ?? 'The analysis request could not be completed. Please retry in a moment.';
    const titleMap: Record<AppError['code'], string> = {
      empty_input: 'Empty request',
      over_limit: 'Request too long',
      network_error: 'Connection error',
      api_error: 'Analysis service error',
      missing_key: 'API key not configured',
      invalid_json: 'Invalid JSON returned',
      schema_invalid: 'Response validation failed',
      rate_limit: 'Rate limit reached',
      unauthenticated: 'Sign-in required',
      pdf_font_error: 'PDF font error',
    };
    throw new AnalysisApiError({
      code,
      title: titleMap[code] ?? 'Analysis error',
      message,
      retryable: errPayload?.retryable ?? (code !== 'missing_key' && code !== 'unauthenticated'),
    });
  }

  const okBody = body as { model?: string; raw?: unknown };
  const validation = validateGeminiResponse(okBody?.raw);
  if (!validation.ok) {
    throw new AnalysisApiError({
      code: 'schema_invalid',
      title: 'Response validation failed',
      message: validation.reason,
      retryable: true,
    });
  }

  return {
    model: typeof okBody.model === 'string' && okBody.model.trim() ? okBody.model.trim() : 'gemini-helium',
    raw: validation.data,
  };
}

/**
 * Runs the full BriefReady 4.0 production pipeline:
 * 1. Client-side input validation
 * 2. Gemini JSON analysis via /api/analyse
 * 3. Deterministic quote verification
 * 4. One-retry rule if any quote fails verification
 * 5. Deterministic readiness calculation, 12-section brief build, and question ranking
 */
export async function runFullAnalysisPipeline(
  requestText: string,
  options?: { skipGibberishLocalShortCircuit?: boolean; onStatusChange?: (msg: string) => void }
): Promise<PipelineSuccessResult> {
  const inputCheck = validateRequestInput(requestText);
  if (!inputCheck.valid) {
    throw new AnalysisApiError({
      code: inputCheck.code ?? 'empty_input',
      title: inputCheck.code === 'over_limit' ? 'Request too long' : 'Empty request',
      message: inputCheck.message ?? 'Please paste a client request first.',
      retryable: false,
    });
  }

  const langDetection = detectTamilOrMixedLanguage(requestText);

  // If obviously gibberish / non-project input, return 0 Confirmed items cleanly without hallucinating
  if (!options?.skipGibberishLocalShortCircuit && isLikelyNonProjectText(requestText)) {
    const emptyItems: VerifiedAnalysisItem[] = [];
    const readiness = calculateReadiness(emptyItems);
    const brief = buildProjectBrief(emptyItems);
    const config = await fetchServerConfig();
    return {
      requestText,
      modelName: config.model,
      items: emptyItems,
      rejected: [],
      readiness,
      brief,
      questions: [],
      languageNote: langDetection.note,
      emptyNotice: GIBBERISH_FRIENDLY_MESSAGE,
      retriedVerification: false,
      stillRejectedAfterRetry: false,
    };
  }

  options?.onStatusChange?.('Analysing request structure and extracting quotes...');
  const firstCall = await callAnalyseEndpoint(requestText);
  let activeModel = firstCall.model;
  let activeRaw = firstCall.raw;

  options?.onStatusChange?.('Verifying every quote against the original request...');
  let verification = verifyAnalysisItems(requestText, activeRaw.items);
  let retriedVerification = false;
  let stillRejectedAfterRetry = false;

  // One-retry rule: retry Gemini call EXACTLY ONCE if any item is rejected
  if (verification.rejectedCount > 0) {
    retriedVerification = true;
    options?.onStatusChange?.(
      `${verification.rejectedCount} ${verification.rejectedCount === 1 ? 'quote' : 'quotes'} failed verification. Retrying once for exact wording...`
    );

    try {
      const retryCall = await callAnalyseEndpoint(requestText, {
        rejectedItems: verification.rejected.map((r) => ({
          id: r.itemId,
          title: r.title,
          quote: r.failedQuote,
          quote_secondary: r.failedQuoteSecondary,
          reason: r.reason,
        })),
      });
      activeModel = retryCall.model;
      activeRaw = retryCall.raw;
      verification = verifyAnalysisItems(requestText, activeRaw.items);
    } catch {
      // Keep first verified (downgraded) result if retry request itself fails
    }

    if (verification.rejectedCount > 0) {
      stillRejectedAfterRetry = true;
    }
  }

  const readiness = calculateReadiness(verification.items);
  const brief = buildProjectBrief(verification.items);
  const questions = generateClientQuestions(verification.items);

  const combinedLanguageNote = langDetection.note ?? activeRaw.language_note;
  const emptyNotice =
    readiness.counts.Confirmed === 0 && verification.items.length === 0
      ? GIBBERISH_FRIENDLY_MESSAGE
      : isLikelyNonProjectText(requestText) && readiness.counts.Confirmed === 0
        ? GIBBERISH_FRIENDLY_MESSAGE
        : null;

  return {
    requestText,
    modelName: activeModel,
    items: verification.items,
    rejected: verification.rejected,
    readiness,
    brief,
    questions,
    languageNote: combinedLanguageNote,
    emptyNotice,
    retriedVerification,
    stillRejectedAfterRetry,
  };
}

export async function fetchClarificationQuestions(
  requestText: string,
  items: VerifiedAnalysisItem[],
  excludeQuestions: string[] = []
): Promise<{ model: string; questions: import('../types/clarification').ClarificationQuestion[] }> {
  const { getEligibleGapItems, validateClarificationQuestions } = await import('./clarification');
  const gaps = getEligibleGapItems(items);
  if (gaps.length === 0) {
    const cfg = await fetchServerConfig();
    return { model: cfg.model, questions: [] };
  }

  const token = await getAuthIdToken();
  if (!token) {
    throw new AnalysisApiError({
      code: 'unauthenticated',
      title: 'Sign-in required',
      message: 'Please sign in with Google to generate clarification questions.',
      retryable: false,
    });
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch('/api/clarify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        requestText,
        gapItems: gaps.map((g) => ({
          id: g.id,
          category: g.category,
          title: g.title,
          quote: g.quote,
          quote_secondary: g.quote_secondary,
          interpretation: g.interpretation,
          why_it_matters: g.why_it_matters,
        })),
        excludeQuestions: excludeQuestions.slice(0, 20),
      }),
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    throw new AnalysisApiError({
      code: 'network_error',
      title: isAbort ? 'Request timed out' : 'Connection error',
      message: isAbort
        ? 'Generating clarification questions timed out. Your saved answers are safe — please retry.'
        : 'Could not reach the clarification service. Your saved answers are safe — please retry.',
      retryable: true,
    });
  } finally {
    window.clearTimeout(timeoutId);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AnalysisApiError({
      code: 'invalid_json',
      title: 'Unexpected response format',
      message: 'Could not read clarification questions. Please retry.',
      retryable: true,
    });
  }

  if (!response.ok) {
    const errPayload = body as { errorCode?: AppError['code']; message?: string; retryable?: boolean };
    throw new AnalysisApiError({
      code: errPayload?.errorCode ?? 'api_error',
      title: 'Question generation failed',
      message: errPayload?.message ?? 'Could not generate clarification questions right now. Please retry.',
      retryable: errPayload?.retryable ?? true,
    });
  }

  const okBody = body as { model?: string; questions?: unknown };
  const validated = validateClarificationQuestions({ questions: okBody?.questions }, items);
  if (!validated.ok) {
    throw new AnalysisApiError({
      code: 'schema_invalid',
      title: 'Validation failed',
      message: validated.reason,
      retryable: true,
    });
  }

  return {
    model: typeof okBody.model === 'string' && okBody.model.trim() ? okBody.model.trim() : 'gemini-helium',
    questions: validated.questions,
  };
}
