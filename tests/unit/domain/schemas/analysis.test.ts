import { analysisResultSchema } from '../../../../src/domain/schemas/analysis';
import { stockSchema } from '../../../../src/domain/schemas/stock';

test('accepts a valid local analysis result', () => {
  const result = analysisResultSchema.safeParse({
    action: 'watch',
    confidence: 62,
    signals: {
      trend: 'mixed',
      volume: 'neutral',
      risk: 'elevated',
      event: 'none',
    },
    reasons: ['Trend is not strong enough yet'],
    risks: ['Volatility is elevated'],
    waitCondition: 'Wait for stronger volume confirmation',
    disclaimer: 'For decision support only',
    sourceMode: 'local_template',
  });

  expect(result.success).toBe(true);
});

test('accepts a basic stock record', () => {
  const result = stockSchema.safeParse({
    ticker: '600519',
    name: 'Kweichow Moutai',
    market: 'SSE',
  });

  expect(result.success).toBe(true);
});
