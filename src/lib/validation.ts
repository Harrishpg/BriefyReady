import { z } from 'zod';
import type { RawGeminiAnalysisResponse } from '../types/analysis';

export const MAX_REQUEST_CHARS = 10000;

export const GIBBERISH_FRIENDLY_MESSAGE =
  'We could not find a clear project request. Try adding what the client wants built, who it is for, and any deadline or budget they mentioned.';

export const EXAMPLE_BAKERY_REQUEST = "i need website for the my uncle's bakery";

export interface InputValidationResult {
  valid: boolean;
  code?: 'empty_input' | 'over_limit';
  message?: string;
  overage?: number;
}

export function validateRequestInput(text: string): InputValidationResult {
  if (typeof text !== 'string' || text.trim().length === 0) {
    return {
      valid: false,
      code: 'empty_input',
      message: 'Please paste a client request first.',
    };
  }
  if (text.length > MAX_REQUEST_CHARS) {
    const overage = text.length - MAX_REQUEST_CHARS;
    return {
      valid: false,
      code: 'over_limit',
      overage,
      message: `Your request is ${overage.toLocaleString()} ${overage === 1 ? 'character' : 'characters'} over the ${MAX_REQUEST_CHARS.toLocaleString()}-character limit. Please shorten it before analysing.`,
    };
  }
  return { valid: true };
}

const AnalysisItemSchema = z.object({
  id: z.string().min(1).max(64),
  category: z.enum(['Confirmed', 'Unclear', 'Missing', 'Conflict', 'Risk']),
  title: z.string().min(1).max(200),
  quote: z.string().nullable(),
  quote_secondary: z.string().nullable(),
  interpretation: z.string().min(1).max(1500),
  why_it_matters: z.string().min(1).max(1000),
  confidence: z.enum(['High', 'Medium', 'Low']),
}).strict();

export const GeminiAnalysisResponseSchema = z.object({
  language_note: z.string().max(600).nullable(),
  items: z.array(AnalysisItemSchema).max(60),
}).strict();

export function validateGeminiResponse(
  payload: unknown
): { ok: true; data: RawGeminiAnalysisResponse } | { ok: false; reason: string } {
  const result = GeminiAnalysisResponseSchema.safeParse(payload);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path?.join('.') || 'response';
    return {
      ok: false,
      reason: `Schema validation failed at "${path}": ${firstIssue?.message ?? 'unexpected format'}.`,
    };
  }
  return { ok: true, data: result.data };
}

const TAMIL_SCRIPT_RE = /[\u0B80-\u0BFF]/;

const TANGLISH_KEYWORDS = new Set([
  'enaku', 'enakku', 'oru', 'venum', 'venda', 'vendam', 'mudikanum',
  'pathukalam', 'paathukalam', 'panna', 'pannanum', 'panunga', 'sollunga',
  'evlo', 'romba', 'konjam', 'kudunga', 'iruku', 'irukku', 'theriyum',
  'eppo', 'unga', 'nama', 'vaanga', 'fasta', 'podanum', 'kedaikum',
  'nalla', 'illa', 'illai', 'seri', 'kadai', 'la', 'kulla', 'varum',
  'mudiyuma', 'selavu', 'kaasu', 'panam', 'sari', 'inga', 'anga',
  'irukanum', 'venuma', 'pannu', 'paaru',
]);

export function detectTamilOrMixedLanguage(text: string): {
  hasTamilScript: boolean;
  isTanglish: boolean;
  detected: boolean;
  note: string | null;
} {
  const hasTamilScript = TAMIL_SCRIPT_RE.test(text);
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  let tanglishMatches = 0;
  for (const w of words) {
    if (TANGLISH_KEYWORDS.has(w)) {
      tanglishMatches++;
    }
  }
  const isTanglish = tanglishMatches >= 2;
  const detected = hasTamilScript || isTanglish;

  if (!detected) {
    return { hasTamilScript: false, isTanglish: false, detected: false, note: null };
  }

  const label = hasTamilScript
    ? 'Tamil script detected'
    : 'Mixed Tamil–English (Tanglish) phrasing detected';

  return {
    hasTamilScript,
    isTanglish,
    detected: true,
    note: `${label}. Original wording is preserved verbatim in all quotes, while interpretations and client questions are written in English.`,
  };
}

/**
 * Lightweight heuristic to identify obviously non-project / gibberish inputs
 * (e.g. "asdfghjkl", single meaningless token, punctuation only).
 */
export function isLikelyNonProjectText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;

  // Strip punctuation/whitespace
  const alphaNum = trimmed.replace(/[\s\p{P}\p{S}]/gu, '');
  if (alphaNum.length < 4) return true;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    const word = words[0].toLowerCase();
    // Single word that isn't a real project request
    if (word.length >= 6 && /^[a-z]+$/.test(word)) {
      const hasProjectWord = /(website|webapp|app|shop|store|bakery|portal|logo|design|software|system|dashboard|page|site)/.test(word);
      if (!hasProjectWord) return true;
    }
    return !/(website|app|bakery|store|shop|logo|portfolio)/.test(word);
  }

  // Mostly repeated chars or keyboard smash
  const uniqueChars = new Set(alphaNum.toLowerCase()).size;
  if (uniqueChars <= 2 && alphaNum.length >= 5) return true;

  return false;
}
