import { useRef, useState } from 'react';

import { evaluateStock } from '../../domain/decision-engine/evaluateStock';
import { renderExplanation } from '../../domain/explanation-template/renderExplanation';
import { analysisResultSchema, type AnalysisResult } from '../../domain/schemas/analysis';
import { loadRealtimeSnapshot } from '../../infra/quote-provider/loadRealtimeSnapshot';
import type { RealtimeSnapshot } from '../../infra/quote-provider/types';
import { enhanceExplanation } from '../../infra/remote-explainer/enhanceExplanation';

const LOCAL_DISCLAIMER = '仅供决策辅助，不构成投资建议。';

export interface LocalAnalysisViewModel {
  summary: string;
  confidence: number;
  reasonLines: string[];
  riskLines: string[];
  waitLine: string;
}

export interface LocalAnalysisResult {
  ticker: string;
  name: string;
  analysis: AnalysisResult;
  display: LocalAnalysisViewModel;
  quote: {
    sourceName: RealtimeSnapshot['sourceName'];
    quoteTime: RealtimeSnapshot['quoteTime'];
    usedFallback: RealtimeSnapshot['usedFallback'];
    freshness: RealtimeSnapshot['freshness'];
  };
}

export interface UseAnalyzeStockOptions {
  loadSnapshot?: typeof loadRealtimeSnapshot;
  enhancementMode?: boolean;
  enhanceRemote?: typeof enhanceExplanation;
}

export function useAnalyzeStock(options: UseAnalyzeStockOptions = {}) {
  const {
    loadSnapshot = loadRealtimeSnapshot,
    enhancementMode = false,
    enhanceRemote = enhanceExplanation,
  } = options;
  const [result, setResult] = useState<LocalAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const requestIdRef = useRef(0);

  async function analyzeStock(ticker: string) {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setError(null);
    setIsLoading(true);

    const normalizedTicker = ticker.trim();
    if (!normalizedTicker) {
      setError('请输入股票代码后再开始分析。');
      setResult(null);
      setIsLoading(false);
      return;
    }

    try {
      setResult(null);
      const snapshot = await loadSnapshot(normalizedTicker);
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

      if (requestId !== requestIdRef.current) {
        return;
      }

      const localDisplay = {
        summary: explanation.summary,
        confidence: analysisResult.confidence,
        reasonLines: explanation.reasonLines,
        riskLines: explanation.riskLines,
        waitLine: explanation.waitLine,
      };

      const enhanced = enhancementMode
        ? await enhanceRemote({
            localAnalysis: analysisResult,
            localDisplay,
          })
        : {
            analysis: analysisResult,
            display: localDisplay,
            sourceMode: 'local_template' as const,
          };

      if (requestId !== requestIdRef.current) {
        return;
      }

      setResult({
        ticker: normalizedTicker,
        name: snapshot.name,
        analysis: enhanced.analysis,
        display: enhanced.display,
        quote: {
          sourceName: snapshot.sourceName,
          quoteTime: snapshot.quoteTime,
          usedFallback: snapshot.usedFallback,
          freshness: snapshot.freshness,
        },
      });
    } catch (caughtError) {
      if (requestId !== requestIdRef.current) {
        return;
      }

      const message =
        caughtError instanceof Error ? formatErrorMessage(caughtError.message) : '分析暂时失败，请稍后重试。';
      setError(message);
      setResult(null);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }

  return {
    analyzeStock,
    error,
    isLoading,
    result,
  };
}

function formatErrorMessage(message: string) {
  if (message === 'Realtime quote unavailable from both providers.') {
    return '实时行情暂时不可用，请稍后重试。';
  }

  return message;
}
