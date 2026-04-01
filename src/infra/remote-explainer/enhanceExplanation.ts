import { z } from 'zod';

import type { AnalysisResult } from '../../domain/schemas/analysis';

const trimmedString = z.string().trim().min(1);

const remoteEnhancementSchema = z
  .object({
    reasonLines: z.array(trimmedString).min(1).max(3),
  })
  .strict();

export interface LocalExplanationViewModel {
  summary: string;
  confidence: number;
  reasonLines: string[];
  riskLines: string[];
  waitLine: string;
}

export interface EnhanceExplanationOptions {
  localAnalysis: AnalysisResult;
  localDisplay: LocalExplanationViewModel;
  fetcher?: (payload: {
    action: AnalysisResult['action'];
    confidence: number;
    reasonLines: string[];
    riskLines: string[];
    waitLine: string;
  }) => Promise<unknown>;
}

export interface EnhancedExplanationResult {
  analysis: AnalysisResult;
  display: LocalExplanationViewModel;
  sourceMode: AnalysisResult['sourceMode'];
}

async function defaultFetcher() {
  throw new Error('Remote explanation enhancement is not configured.');
}

export async function enhanceExplanation({
  localAnalysis,
  localDisplay,
  fetcher = defaultFetcher,
}: EnhanceExplanationOptions): Promise<EnhancedExplanationResult> {
  try {
    const remotePayload = await fetcher({
      action: localAnalysis.action,
      confidence: localAnalysis.confidence,
      reasonLines: localDisplay.reasonLines,
      riskLines: localDisplay.riskLines,
      waitLine: localDisplay.waitLine,
    });
    const parsed = remoteEnhancementSchema.parse(remotePayload);

    if (
      parsed.reasonLines.length !== localDisplay.reasonLines.length ||
      !hasConsistentReasoning(
        localAnalysis,
        localDisplay.reasonLines,
        parsed.reasonLines,
      )
    ) {
      return {
        analysis: localAnalysis,
        display: localDisplay,
        sourceMode: 'local_template',
      };
    }

    const remoteAnalysis: AnalysisResult = {
      ...localAnalysis,
      sourceMode: 'remote_enhanced',
    };

    return {
      analysis: remoteAnalysis,
      display: {
        ...localDisplay,
        reasonLines: parsed.reasonLines,
      },
      sourceMode: 'remote_enhanced',
    };
  } catch {
    return {
      analysis: localAnalysis,
      display: localDisplay,
      sourceMode: 'local_template',
    };
  }
}

function hasConsistentReasoning(
  localAnalysis: AnalysisResult,
  localReasonLines: string[],
  remoteReasonLines: string[],
) {
  if (
    localReasonLines.length !== remoteReasonLines.length ||
    !localReasonLines.every((localLine, index) =>
      isConstrainedParaphrase(localLine, remoteReasonLines[index]),
    )
  ) {
    return false;
  }

  const normalizedReasons = remoteReasonLines.map((line) => line.toLowerCase());
  const suggestsImmediateBuy = normalizedReasons.some((line) =>
    /\b(buy|enter|bullish|ready to buy|strong buy)\b/.test(line),
  );
  const suggestsLowRisk = normalizedReasons.some((line) =>
    /\b(low risk|safe setup|risk is low)\b/.test(line),
  );
  const suggestsAvoidingEntry = normalizedReasons.some((line) =>
    /\b(avoid|hold off|stay out|do not enter|don't enter|wait until)\b/.test(line),
  );

  if (localAnalysis.action !== 'buy' && suggestsImmediateBuy) {
    return false;
  }

  if (localAnalysis.action === 'buy' && suggestsAvoidingEntry) {
    return false;
  }

  if (
    (localAnalysis.action === 'watch' || localAnalysis.action === 'avoid') &&
    (localAnalysis.signals.risk !== 'low' || localAnalysis.signals.trend !== 'positive') &&
    suggestsLowRisk
  ) {
    return false;
  }

  return true;
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'before',
  'for',
  'from',
  'in',
  'into',
  'is',
  'it',
  'its',
  'now',
  'of',
  'on',
  'or',
  'so',
  'still',
  'than',
  'that',
  'the',
  'their',
  'this',
  'to',
  'until',
  'up',
  'yet',
]);

function isConstrainedParaphrase(localLine: string, remoteLine: string) {
  if (!hasConsistentLinePolarity(localLine, remoteLine)) {
    return false;
  }

  const localKeywords = extractKeywords(localLine);
  const remoteKeywords = extractKeywords(remoteLine);

  if (localKeywords.length === 0 || remoteKeywords.length === 0) {
    return normalizeLine(localLine) === normalizeLine(remoteLine);
  }

  const localKeywordSet = new Set(localKeywords);
  const remoteKeywordSet = new Set(remoteKeywords);
  const sharedKeywords = [...remoteKeywordSet].filter((token) => localKeywordSet.has(token));
  const addedKeywords = [...remoteKeywordSet].filter((token) => !localKeywordSet.has(token));
  const minimumSharedKeywords = Math.min(2, localKeywordSet.size);

  return (
    sharedKeywords.length >= minimumSharedKeywords &&
    remoteKeywordSet.size <= localKeywordSet.size + 2 &&
    addedKeywords.length <= sharedKeywords.length + 2
  );
}

function extractKeywords(line: string) {
  return normalizeLine(line)
    .split(' ')
    .filter((token) => token.length >= 4 && !STOP_WORDS.has(token));
}

function normalizeLine(line: string) {
  return line.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

const NEGATION_TERMS = ['not', 'no', 'without', 'lacks', 'lack'];
const POSITIVE_SIGNAL_PATTERNS = [
  /\bstrong enough\b/,
  /\bconfirm(?:s|ed|ing)?\b/,
  /\bsupportive\b/,
  /\bready\b/,
];
const CAUTION_SIGNAL_PATTERNS = [
  /\bnot strong enough\b/,
  /\bneeds?\b/,
  /\bneutral\b/,
  /\blimited\b/,
  /\bwait\b/,
  /\bwithout\b/,
];

function hasConsistentLinePolarity(localLine: string, remoteLine: string) {
  const localNormalized = normalizeLine(localLine);
  const remoteNormalized = normalizeLine(remoteLine);
  const localPolarity = detectLinePolarity(localNormalized);
  const remotePolarity = detectLinePolarity(remoteNormalized);
  const localIsPositive = localPolarity.positiveSignal && !localPolarity.cautionSignal;
  const remoteIsPositive = remotePolarity.positiveSignal && !remotePolarity.cautionSignal;
  const localIsCautious = localPolarity.cautionSignal;
  const remoteIsCautious = remotePolarity.cautionSignal;

  if (
    localPolarity.negatedPositive &&
    remotePolarity.positiveSignal &&
    !remotePolarity.cautionSignal
  ) {
    return false;
  }

  if (
    !localPolarity.positiveSignal &&
    localPolarity.cautionSignal &&
    remotePolarity.negatedPositive
  ) {
    return false;
  }

  if (localIsPositive && remoteIsCautious) {
    return false;
  }

  if (localIsCautious && remoteIsPositive) {
    return false;
  }

  return true;
}

function detectLinePolarity(line: string) {
  const hasNegation = NEGATION_TERMS.some((term) => line.includes(term));
  const positiveSignal = POSITIVE_SIGNAL_PATTERNS.some((pattern) => pattern.test(line));
  const cautionSignal = CAUTION_SIGNAL_PATTERNS.some((pattern) => pattern.test(line));

  return {
    negatedPositive: hasNegation && positiveSignal,
    positiveSignal,
    cautionSignal,
  };
}
