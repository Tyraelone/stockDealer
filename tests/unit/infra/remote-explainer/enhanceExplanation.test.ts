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

const localBuyAnalysis: AnalysisResult = {
  action: 'buy',
  confidence: 84,
  signals: {
    trend: 'positive',
    volume: 'supportive',
    risk: 'low',
    event: 'none',
  },
  reasons: ['Price trend is still pointing up.'],
  risks: ['The move may stall without fresh confirmation.'],
  waitCondition: 'Wait for a pullback that keeps trend and volume intact.',
  disclaimer: 'For decision support only.',
  sourceMode: 'local_template',
};

const localBuyDisplay = {
  summary: 'Current action: buy. Confidence: 84/100.',
  confidence: 84,
  reasonLines: ['Price trend is still pointing up.'],
  riskLines: ['The move may stall without fresh confirmation.'],
  waitLine: 'Wait for a pullback that keeps trend and volume intact.',
};

const localMultiReasonAnalysis: AnalysisResult = {
  action: 'watch',
  confidence: 58,
  signals: {
    trend: 'mixed',
    volume: 'neutral',
    risk: 'elevated',
    event: 'none',
  },
  reasons: [
    'Price trend is not strong enough yet.',
    'Volume remains neutral, so conviction is limited.',
  ],
  risks: ['Volatility is elevated.'],
  waitCondition: 'Wait for stronger volume confirmation.',
  disclaimer: 'For decision support only.',
  sourceMode: 'local_template',
};

const localMultiReasonDisplay = {
  summary: 'Current action: watch. Confidence: 58/100.',
  confidence: 58,
  reasonLines: [
    'Price trend is not strong enough yet.',
    'Volume remains neutral, so conviction is limited.',
  ],
  riskLines: ['Volatility is elevated.'],
  waitLine: 'Wait for stronger volume confirmation.',
};

test('uses constrained rewritten reasons when the remote payload preserves line correspondence', async () => {
  const result = await enhanceExplanation({
    localAnalysis: localMultiReasonAnalysis,
    localDisplay: localMultiReasonDisplay,
    fetcher: async () => ({
      reasonLines: [
        'Price trend still needs cleaner confirmation before acting.',
        'Neutral volume still leaves conviction limited.',
      ],
    }),
  });

  expect(result.sourceMode).toBe('remote_enhanced');
  expect(result.display.reasonLines).toEqual([
    'Price trend still needs cleaner confirmation before acting.',
    'Neutral volume still leaves conviction limited.',
  ]);
  expect(result.display.summary).toBe(localMultiReasonDisplay.summary);
  expect(result.display.riskLines).toEqual(localMultiReasonDisplay.riskLines);
  expect(result.display.waitLine).toBe(localMultiReasonDisplay.waitLine);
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

test('falls back to the local template when a local buy is rewritten into an avoid-or-wait message', async () => {
  const result = await enhanceExplanation({
    localAnalysis: localBuyAnalysis,
    localDisplay: localBuyDisplay,
    fetcher: async () => ({
      reasonLines: ['Avoid entering now until the setup improves.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localBuyAnalysis);
  expect(result.display).toEqual(localBuyDisplay);
});

test('falls back to the local template when a remote rewrite drifts away from the original reason lines', async () => {
  const result = await enhanceExplanation({
    localAnalysis: localMultiReasonAnalysis,
    localDisplay: localMultiReasonDisplay,
    fetcher: async () => ({
      reasonLines: [
        'Institutional support is building quickly.',
        'Sector momentum now points to an immediate breakout.',
      ],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localMultiReasonAnalysis);
  expect(result.display).toEqual(localMultiReasonDisplay);
});

test('falls back to the local template when a rewrite flips a negated price-trend reason into a positive one', async () => {
  const result = await enhanceExplanation({
    localAnalysis,
    localDisplay,
    fetcher: async () => ({
      reasonLines: ['Price trend is strong enough now.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localAnalysis);
  expect(result.display).toEqual(localDisplay);
});

test('falls back to the local template when a positive-trend reason is rewritten as holding up but still needing confirmation', async () => {
  const result = await enhanceExplanation({
    localAnalysis: localBuyAnalysis,
    localDisplay: localBuyDisplay,
    fetcher: async () => ({
      reasonLines: ['Price trend is holding up but still needs confirmation.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localBuyAnalysis);
  expect(result.display).toEqual(localBuyDisplay);
});

test('falls back to the local template when positive-trend rewrites stay conditional or temporary', async () => {
  const result = await enhanceExplanation({
    localAnalysis: localBuyAnalysis,
    localDisplay: localBuyDisplay,
    fetcher: async () => ({
      reasonLines: [
        'Price trend bullish pending confirmation.',
        'Price trend constructive pending confirmation.',
        'Price trend remains positive for now.',
      ],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localBuyAnalysis);
  expect(result.display).toEqual(localBuyDisplay);
});

test('falls back to the local template when a positive-trend rewrite says bullish confirmation is pending', async () => {
  const result = await enhanceExplanation({
    localAnalysis: localBuyAnalysis,
    localDisplay: localBuyDisplay,
    fetcher: async () => ({
      reasonLines: ['Price trend bullish, confirmation pending.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localBuyAnalysis);
  expect(result.display).toEqual(localBuyDisplay);
});

test('falls back to the local template when positive-trend rewrites use nearby temporizing or conditional variants', async () => {
  const result = await enhanceExplanation({
    localAnalysis: localBuyAnalysis,
    localDisplay: localBuyDisplay,
    fetcher: async () => ({
      reasonLines: [
        'Price trend remains positive so far.',
        'Price trend remains positive at the moment.',
        'Price trend is bullish for the moment.',
      ],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localBuyAnalysis);
  expect(result.display).toEqual(localBuyDisplay);
});

test('falls back to the local template when a positive-trend rewrite makes bullishness conditional', async () => {
  const result = await enhanceExplanation({
    localAnalysis: localBuyAnalysis,
    localDisplay: localBuyDisplay,
    fetcher: async () => ({
      reasonLines: ['Price trend is bullish if confirmation holds.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localBuyAnalysis);
  expect(result.display).toEqual(localBuyDisplay);
});

test('falls back to the local template when a rewrite turns a mixed-trend reason into improving momentum', async () => {
  const result = await enhanceExplanation({
    localAnalysis,
    localDisplay,
    fetcher: async () => ({
      reasonLines: ['Price trend is improving now.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localAnalysis);
  expect(result.display).toEqual(localDisplay);
});

test('falls back to the local template when a rewrite turns a mixed-trend reason into no-longer-weak momentum', async () => {
  const result = await enhanceExplanation({
    localAnalysis,
    localDisplay,
    fetcher: async () => ({
      reasonLines: ['Price trend is no longer weak.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localAnalysis);
  expect(result.display).toEqual(localDisplay);
});

test('falls back to the local template when a mixed-trend reason is rewritten with positive-through-negation wording', async () => {
  const result = await enhanceExplanation({
    localAnalysis,
    localDisplay,
    fetcher: async () => ({
      reasonLines: ['Price trend is not weak anymore.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localAnalysis);
  expect(result.display).toEqual(localDisplay);
});

test('falls back to the local template when a mixed-trend reason is rewritten as strengthening momentum', async () => {
  const result = await enhanceExplanation({
    localAnalysis,
    localDisplay,
    fetcher: async () => ({
      reasonLines: ['Price trend is not weak and is strengthening.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localAnalysis);
  expect(result.display).toEqual(localDisplay);
});

test('falls back to the local template when a mixed-trend reason is rewritten as lacking weakness', async () => {
  const result = await enhanceExplanation({
    localAnalysis,
    localDisplay,
    fetcher: async () => ({
      reasonLines: ['Price trend lacks weakness.'],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localAnalysis);
  expect(result.display).toEqual(localDisplay);
});

test('falls back to the local template when a rewrite flips limited volume conviction into confirmation', async () => {
  const result = await enhanceExplanation({
    localAnalysis: localMultiReasonAnalysis,
    localDisplay: localMultiReasonDisplay,
    fetcher: async () => ({
      reasonLines: [
        'Price trend still needs cleaner confirmation before acting.',
        'Volume now confirms the move with conviction.',
      ],
    }),
  });

  expect(result.sourceMode).toBe('local_template');
  expect(result.analysis).toEqual(localMultiReasonAnalysis);
  expect(result.display).toEqual(localMultiReasonDisplay);
});
