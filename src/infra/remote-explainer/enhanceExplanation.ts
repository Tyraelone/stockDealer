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
  if (!hasConsistentReasonBucket(localLine, remoteLine)) {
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

type ReasonBucket =
  | 'trend_positive'
  | 'trend_mixed'
  | 'trend_weak'
  | 'volume_supportive'
  | 'volume_neutral'
  | 'volume_fading'
  | 'event_supportive'
  | 'volatility_elevated'
  | 'setup_fragile'
  | 'momentum_not_enough'
  | 'move_lacks_confirmation'
  | 'price_swings_high'
  | 'negative_event_risk';

const LOCAL_REASON_BUCKETS = new Map<string, ReasonBucket>([
  ['price trend is still pointing up', 'trend_positive'],
  ['price trend is not strong enough yet', 'trend_mixed'],
  ['price trend is still weak', 'trend_weak'],
  ['volume is confirming the move', 'volume_supportive'],
  ['volume is not confirming the move yet', 'volume_neutral'],
  ['volume remains neutral so conviction is limited', 'volume_neutral'],
  ['volume is fading', 'volume_fading'],
  ['event risk is currently supportive', 'event_supportive'],
  ['the setup is still too volatile to trust fully', 'volatility_elevated'],
  ['volatility is elevated', 'volatility_elevated'],
  ['the setup is still too fragile to trust', 'setup_fragile'],
  ['momentum is not enough to offset the risk', 'momentum_not_enough'],
  ['the move lacks enough confirmation', 'move_lacks_confirmation'],
  ['price swings are still too large', 'price_swings_high'],
  ['negative event risk can override the setup', 'negative_event_risk'],
]);

function hasConsistentReasonBucket(localLine: string, remoteLine: string) {
  const localBucket = classifyReasonBucket(localLine);
  if (!localBucket) {
    return false;
  }

  return remoteLineMatchesBucket(localBucket, normalizeLine(remoteLine));
}

function classifyReasonBucket(localLine: string) {
  return LOCAL_REASON_BUCKETS.get(normalizeLine(localLine)) ?? null;
}

function remoteLineMatchesBucket(bucket: ReasonBucket, normalizedRemoteLine: string) {
  switch (bucket) {
    case 'trend_positive':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [
          ['trend'],
          [
            'still pointing up',
            'pointing up',
            'uptrend intact',
            'uptrend remains intact',
            'remains positive',
            'staying positive',
            'positive momentum',
            'bullish',
          ],
        ],
        forbidden: [
          'weak',
          'not strong enough',
          'improving now',
          'no longer weak',
          'holding up but',
          'constructive',
          'pending confirmation',
          'confirmation pending',
          'pending',
          'for now',
          'so far',
          'at the moment',
          'for the moment',
          'if confirmation holds',
          'if momentum holds',
          'if support holds',
          'if',
          'still needs confirmation',
          'needs confirmation',
          'not fully confirmed',
          'still unclear',
          'unclear',
          'uncertain',
          'temporary',
          'temporarily',
          'moment',
          'yet',
          'though',
          'however',
        ],
      });
    case 'trend_mixed':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [
          ['trend'],
          [
            'not strong enough',
            'not enough',
            'insufficient',
            'unclear',
            'still needs',
            'needs confirmation',
            'needs cleaner confirmation',
            'waiting for confirmation',
            'wait for confirmation',
            'still too mixed',
            'too mixed',
            'not yet confirmed',
          ],
        ],
        forbidden: ['improving', 'strengthening', 'no longer weak', 'anymore', 'pointing up', 'ready', 'bullish', 'weakness'],
      });
    case 'trend_weak':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['trend'], ['weak', 'soft', 'fading', 'down']],
        forbidden: ['improving', 'no longer weak', 'strong enough', 'pointing up'],
      });
    case 'volume_supportive':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['volume'], ['confirm', 'supportive', 'backing']],
        forbidden: ['not confirming', 'neutral', 'limited', 'fading', 'weak'],
      });
    case 'volume_neutral':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['volume'], ['neutral', 'not confirming', 'limited', 'needs', 'confirmation']],
        forbidden: ['confirms', 'confirming', 'supportive', 'surging', 'expanding'],
      });
    case 'volume_fading':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['volume'], ['fading', 'weak', 'slowing']],
        forbidden: ['confirm', 'supportive', 'expanding'],
      });
    case 'event_supportive':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['event'], ['supportive', 'helpful', 'positive']],
        forbidden: ['negative', 'override'],
      });
    case 'volatility_elevated':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['volatile', 'volatility'], ['elevated', 'high', 'too volatile']],
        forbidden: ['stable', 'calm', 'low risk'],
      });
    case 'setup_fragile':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['setup'], ['fragile', 'too fragile', 'not reliable']],
        forbidden: ['stable', 'ready', 'trustworthy'],
      });
    case 'momentum_not_enough':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['momentum'], ['not enough', 'insufficient', 'not sufficient']],
        forbidden: ['accelerating', 'improving', 'strong enough'],
      });
    case 'move_lacks_confirmation':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['move', 'setup'], ['lacks', 'missing', 'without', 'confirmation']],
        forbidden: ['confirmed', 'confirms', 'fully confirmed'],
      });
    case 'price_swings_high':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['price', 'swings', 'volatility'], ['too large', 'high', 'wild']],
        forbidden: ['stable', 'contained', 'calm'],
      });
    case 'negative_event_risk':
      return matchesBucket(normalizedRemoteLine, {
        requiredAny: [['event'], ['negative', 'override', 'risk']],
        forbidden: ['supportive', 'positive'],
      });
  }
}

function matchesBucket(
  normalizedLine: string,
  rule: { requiredAny: string[][]; forbidden: string[] },
) {
  return (
    rule.requiredAny.every((group) => group.some((term) => normalizedLine.includes(term))) &&
    rule.forbidden.every((term) => !normalizedLine.includes(term))
  );
}
