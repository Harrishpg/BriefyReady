import type {
  CharRange,
  RawAnalysisItem,
  RejectedEvidenceEntry,
  VerificationResult,
  VerifiedAnalysisItem,
} from '../types/analysis';
import { normaliseText, normaliseWithIndexMap } from './normalise.ts';

/**
 * Verifies a single quote against the pre-normalised request and returns
 * the exact UTF-16 character range in the original request, or null if not found.
 */
export function findVerifiedQuoteRange(
  originalRequest: string,
  normalisedRequest: ReturnType<typeof normaliseWithIndexMap>,
  quote: string
): CharRange | null {
  const normQuote = normaliseText(quote);
  if (!normQuote) return null;

  const matchIdx = normalisedRequest.normalised.indexOf(normQuote);
  if (matchIdx === -1) return null;

  const lastIdx = matchIdx + normQuote.length - 1;
  const start = normalisedRequest.indexMap[matchIdx];
  const end = normalisedRequest.endIndexMap[lastIdx];

  if (start === undefined || end === undefined || end <= start || end > originalRequest.length) {
    return null;
  }

  return { start, end };
}

/**
 * Deterministic quote verifier. Pure TypeScript, zero AI calls.
 * - Never silently removes any item.
 * - Downgrades any rejected item to category "Unclear" with status "Evidence rejected".
 * - For Conflict items, BOTH quote and quote_secondary must verify.
 * - Rejects null quotes on Confirmed, Conflict, and Risk items.
 */
export function verifyAnalysisItems(
  originalRequest: string,
  rawItems: RawAnalysisItem[]
): VerificationResult {
  const normReq = normaliseWithIndexMap(originalRequest);
  const verifiedItems: VerifiedAnalysisItem[] = [];
  const rejected: RejectedEvidenceEntry[] = [];
  let verifiedCount = 0;

  for (const item of rawItems) {
    const rejectItem = (reason: string, primaryRange: CharRange | null = null, secondaryRange: CharRange | null = null) => {
      verifiedItems.push({
        id: item.id,
        category: 'Unclear',
        originalCategory: item.category,
        title: item.title,
        quote: item.quote,
        quote_secondary: item.quote_secondary,
        interpretation: item.interpretation,
        why_it_matters: item.why_it_matters,
        confidence: item.confidence === 'High' ? 'Low' : item.confidence,
        verificationStatus: 'rejected',
        rejectionReason: reason,
        primaryRange,
        secondaryRange,
      });

      rejected.push({
        itemId: item.id,
        title: item.title,
        originalCategory: item.category,
        originalClaim: item.interpretation,
        failedQuote: item.quote,
        failedQuoteSecondary: item.quote_secondary,
        reason,
      });
    };

    if (item.category === 'Missing') {
      // Missing items require quote: null; no quote is expected.
      verifiedItems.push({
        id: item.id,
        category: 'Missing',
        originalCategory: 'Missing',
        title: item.title,
        quote: null,
        quote_secondary: null,
        interpretation: item.interpretation,
        why_it_matters: item.why_it_matters,
        confidence: item.confidence,
        verificationStatus: 'not_required',
        rejectionReason: null,
        primaryRange: null,
        secondaryRange: null,
      });
      continue;
    }

    if (item.category === 'Unclear') {
      if (item.quote === null || item.quote.trim() === '') {
        verifiedItems.push({
          id: item.id,
          category: 'Unclear',
          originalCategory: 'Unclear',
          title: item.title,
          quote: null,
          quote_secondary: null,
          interpretation: item.interpretation,
          why_it_matters: item.why_it_matters,
          confidence: item.confidence,
          verificationStatus: 'not_required',
          rejectionReason: null,
          primaryRange: null,
          secondaryRange: null,
        });
        continue;
      }

      const primaryRange = findVerifiedQuoteRange(originalRequest, normReq, item.quote);
      if (!primaryRange) {
        rejectItem(
          `The quote "${item.quote}" could not be matched verbatim in the original request after normalisation.`
        );
        continue;
      }

      verifiedCount++;
      verifiedItems.push({
        id: item.id,
        category: 'Unclear',
        originalCategory: 'Unclear',
        title: item.title,
        quote: item.quote,
        quote_secondary: null,
        interpretation: item.interpretation,
        why_it_matters: item.why_it_matters,
        confidence: item.confidence,
        verificationStatus: 'verified',
        rejectionReason: null,
        primaryRange,
        secondaryRange: null,
      });
      continue;
    }

    if (item.category === 'Conflict') {
      if (!item.quote || item.quote.trim() === '') {
        rejectItem('Conflict item is missing its primary quote.');
        continue;
      }
      if (!item.quote_secondary || item.quote_secondary.trim() === '') {
        rejectItem('Conflict item is missing its secondary quote for the opposing side.');
        continue;
      }

      const primaryRange = findVerifiedQuoteRange(originalRequest, normReq, item.quote);
      const secondaryRange = findVerifiedQuoteRange(originalRequest, normReq, item.quote_secondary);

      if (!primaryRange && !secondaryRange) {
        rejectItem(
          `Neither conflict quote ("${item.quote}" nor "${item.quote_secondary}") matched the original request.`
        );
        continue;
      }
      if (!primaryRange) {
        rejectItem(
          `Primary conflict quote "${item.quote}" was not found in the original request.`,
          null,
          secondaryRange
        );
        continue;
      }
      if (!secondaryRange) {
        rejectItem(
          `Secondary conflict quote "${item.quote_secondary}" was not found in the original request.`,
          primaryRange,
          null
        );
        continue;
      }

      verifiedCount++;
      verifiedItems.push({
        id: item.id,
        category: 'Conflict',
        originalCategory: 'Conflict',
        title: item.title,
        quote: item.quote,
        quote_secondary: item.quote_secondary,
        interpretation: item.interpretation,
        why_it_matters: item.why_it_matters,
        confidence: item.confidence,
        verificationStatus: 'verified',
        rejectionReason: null,
        primaryRange,
        secondaryRange,
      });
      continue;
    }

    // Confirmed and Risk require a non-null verified exact quote
    if (!item.quote || item.quote.trim() === '') {
      rejectItem(`${item.category} item requires an exact quote from the original request, but none was provided.`);
      continue;
    }

    const primaryRange = findVerifiedQuoteRange(originalRequest, normReq, item.quote);
    if (!primaryRange) {
      rejectItem(
        `The quote "${item.quote}" was not found in the original request after normalisation.`
      );
      continue;
    }

    verifiedCount++;
    verifiedItems.push({
      id: item.id,
      category: item.category,
      originalCategory: item.category,
      title: item.title,
      quote: item.quote,
      quote_secondary: null,
      interpretation: item.interpretation,
      why_it_matters: item.why_it_matters,
      confidence: item.confidence,
      verificationStatus: 'verified',
      rejectionReason: null,
      primaryRange,
      secondaryRange: null,
    });
  }

  return {
    items: verifiedItems,
    rejected,
    verifiedCount,
    rejectedCount: rejected.length,
  };
}
