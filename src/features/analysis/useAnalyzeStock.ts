import { useState } from 'react';

import { evaluateStock } from '../../domain/decision-engine/evaluateStock';
import { renderExplanation } from '../../domain/explanation-template/renderExplanation';
import { analysisResultSchema, type AnalysisResult } from '../../domain/schemas/analysis';
import { loadLocalSnapshot } from '../../infra/data-provider/loadLocalSnapshot';

const LOCAL_DISCLAIMER = 'For decision support only.';

export interface LocalAnalysisViewModel {
  summary: string;
  confidence: number;
  reasonLines: string[];
  riskLines: string[];
  waitLine: string;
}

export function useAnalyzeStock() {
  const [result, setResult] = useState<LocalAnalysisViewModel | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function analyzeStock(ticker: string) {
    setError(null);

    const normalizedTicker = ticker.trim();
    if (!normalizedTicker) {
      setError('Enter a stock code before analyzing.');
      setResult(null);
      return;
    }

    try {
      const snapshot = await loadLocalSnapshot(normalizedTicker);
      const decision = evaluateStock({
        closes: snapshot.closes,
        volumes: snapshot.volumes,
        eventRisk: snapshot.eventRisk,
      });

      const analysisResult: AnalysisResult = analysisResultSchema.parse({
        ...decision,
        disclaimer: LOCAL_DISCLAIMER,
        sourceMode: 'local_template',
      });

      const explanation = renderExplanation({
        action: analysisResult.action,
        confidence: analysisResult.confidence,
        reasons: analysisResult.reasons,
        risks: analysisResult.risks,
        waitCondition: analysisResult.waitCondition,
      });

      setResult({
        summary: explanation.summary,
        confidence: analysisResult.confidence,
        reasonLines: explanation.reasonLines,
        riskLines: explanation.riskLines,
        waitLine: explanation.waitLine,
      });
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : 'Analysis failed.';
      setError(message);
      setResult(null);
    }
  }

  return {
    analyzeStock,
    error,
    result,
  };
}
