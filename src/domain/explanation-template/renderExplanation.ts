import type { StockDecisionResult } from '../decision-engine/types';

export interface ExplanationTemplateInput {
  action: StockDecisionResult['action'];
  confidence: StockDecisionResult['confidence'];
  reasons: StockDecisionResult['reasons'];
  risks: StockDecisionResult['risks'];
  waitCondition: StockDecisionResult['waitCondition'];
}

export interface ExplanationTemplateOutput {
  summary: string;
  reasonLines: string[];
  riskLines: string[];
  waitLine: string;
}

export function renderExplanation(result: ExplanationTemplateInput): ExplanationTemplateOutput {
  return {
    summary: `Current action: ${result.action}. Confidence: ${result.confidence}/100.`,
    reasonLines: result.reasons.slice(0, 3),
    riskLines: result.risks.slice(0, 2),
    waitLine: result.waitCondition,
  };
}
