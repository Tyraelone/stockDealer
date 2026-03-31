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

    if (parsed.reasonLines.length > localDisplay.reasonLines.length) {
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
