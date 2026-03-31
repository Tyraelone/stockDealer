export type DecisionAction = 'buy' | 'watch' | 'avoid';
export type TrendSignal = 'positive' | 'mixed' | 'negative';
export type VolumeSignal = 'supportive' | 'neutral' | 'weak';
export type RiskSignal = 'low' | 'elevated' | 'high';
export type EventRiskSignal = 'positive' | 'none' | 'negative';

export interface StockDecisionInput {
  closes: number[];
  volumes: number[];
  eventRisk: EventRiskSignal;
}

export interface StockDecisionSignals {
  trend: TrendSignal;
  volume: VolumeSignal;
  risk: RiskSignal;
  event: EventRiskSignal;
}

export interface StockDecisionResult {
  action: DecisionAction;
  confidence: number;
  signals: StockDecisionSignals;
  reasons: string[];
  risks: string[];
  waitCondition: string;
}
