import { expect, test } from 'vitest';

import { enhanceExplanation } from '../../../../src/infra/remote-explainer/enhanceExplanation';
import type { AnalysisResult } from '../../../../src/domain/schemas/analysis';

const localAnalysis: AnalysisResult = {
  action: 'watch',
  confidence: 62,
  signals: {
    trend: 'mixed',
    volume: 'neutral',
    risk: 'elevated',
    event: 'none',
  },
  reasons: ['Price trend is not strong enough yet.'],
  risks: ['Volatility is elevated.'],
  waitCondition: 'Wait for stronger volume confirmation.',
  disclaimer: 'For decision support only.',
  sourceMode: 'local_template',
};

const localDisplay = {
  summary: 'Current action: watch. Confidence: 62/100.',
  confidence: 62,
  reasonLines: ['Price trend is not strong enough yet.'],
  riskLines: ['Volatility is elevated.'],
  waitLine: 'Wait for stronger volume confirmation.',
};

test('uses rewritten reasons when the remote payload is valid', async () => {
  const result = await enhanceExplanation({
    localAnalysis,
    localDisplay,
    fetcher: async () => ({
      reasonLines: ['Trend still needs cleaner confirmation before acting.'],
    }),
  });

  expect(result.sourceMode).toBe('remote_enhanced');
  expect(result.display.reasonLines).toEqual([
    'Trend still needs cleaner confirmation before acting.',
  ]);
  expect(result.display.summary).toBe(localDisplay.summary);
  expect(result.display.riskLines).toEqual(localDisplay.riskLines);
  expect(result.display.waitLine).toBe(localDisplay.waitLine);
});

test('falls back to the local template when the remote payload is invalid', async () => {
  const result = await enhanceExplanation({
    localAnalysis,
    localDisplay,
    fetcher: async () => ({
      reasonLines: ['Readable reason'],
      action: 'buy',
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.display).toEqual(localDisplay);
});

test('falls back to the local template when rewritten reasons contradict the local rationale', async () => {
  const result = await enhanceExplanation({
    localAnalysis,
    localDisplay,
    fetcher: async () => ({
      reasonLines: ['This setup looks ready to buy right now.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localAnalysis);
  expect(result.display).toEqual(localDisplay);
});
