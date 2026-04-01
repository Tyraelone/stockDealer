export type Exchange = 'SSE' | 'SZSE';

export type FreshnessState = 'active' | 'lunch_break' | 'market_closed';

export interface NormalizedTicker {
  inputTicker: string;
  exchange: Exchange;
  providerSymbol: string;
}

export interface RealtimeSnapshot {
  ticker: string;
  name: string;
  market: Exchange;
  closes: number[];
  volumes: number[];
  eventRisk: 'positive' | 'none' | 'negative';
  quoteTime: string;
  sourceName: string;
  usedFallback: boolean;
  freshness: FreshnessState;
}
