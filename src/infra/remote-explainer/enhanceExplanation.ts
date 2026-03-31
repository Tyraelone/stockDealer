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
      parsed.reasonLines.length > localDisplay.reasonLines.length ||
      !hasConsistentReasoning(localAnalysis, parsed.reasonLines)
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
  remoteReasonLines: string[],
) {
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
