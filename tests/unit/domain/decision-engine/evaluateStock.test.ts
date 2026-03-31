import { evaluateStock } from '../../../../src/domain/decision-engine/evaluateStock';

test('returns buy when trend and volume are supportive without major risk', () => {
  const result = evaluateStock({
    closes: [10, 10.3, 10.6, 10.9],
    volumes: [1000, 1100, 1300, 1500],
    eventRisk: 'none',
  });

  expect(result.action).toBe('buy');
  expect(result.signals.trend).toBe('positive');
  expect(result.signals.volume).toBe('supportive');
});

test('returns watch when signals are mixed', () => {
  const result = evaluateStock({
    closes: [10, 10.1, 9.9, 10],
    volumes: [1000, 980, 1020, 1005],
    eventRisk: 'none',
  });

  expect(result.action).toBe('watch');
});

test('returns avoid when risk is high', () => {
  const result = evaluateStock({
    closes: [10, 11.5, 9.4, 10.7],
    volumes: [1000, 2100, 2300, 2400],
    eventRisk: 'negative',
  });

  expect(result.action).toBe('avoid');
  expect(result.signals.risk).toBe('high');
});

test('keeps high volatility blocking even when event risk is positive', () => {
  const result = evaluateStock({
    closes: [10, 12.5, 8.5, 11.8],
    volumes: [1000, 1200, 1300, 1400],
    eventRisk: 'positive',
  });

  expect(result.action).toBe('avoid');
  expect(result.signals.risk).toBe('high');
});

test('uses blocking rationale for avoid decisions', () => {
  const result = evaluateStock({
    closes: [10, 11.6, 8.7, 11.2],
    volumes: [1000, 1350, 1600, 1800],
    eventRisk: 'none',
  });

  expect(result.action).toBe('avoid');
  expect(result.reasons[0]).toMatch(/risk|volatil|swings/i);
});

test('degrades to watch when data is too sparse', () => {
  const result = evaluateStock({
    closes: [10],
    volumes: [1000],
    eventRisk: 'none',
  });

  expect(result.action).toBe('watch');
  expect(result.signals.trend).toBe('mixed');
  expect(result.signals.volume).toBe('neutral');
});

test('degrades safely when numeric inputs are invalid', () => {
  const result = evaluateStock({
    closes: [0, Number.NaN, Number.POSITIVE_INFINITY, 10],
    volumes: [0, -5, Number.POSITIVE_INFINITY, 1000],
    eventRisk: 'none',
  });

  expect(result.action).toBe('watch');
  expect(result.signals.trend).toBe('mixed');
  expect(result.signals.volume).toBe('neutral');
  expect(result.signals.risk).toBe('elevated');
});

test('degrades safely when the snapshot has partially invalid paired rows', () => {
  const result = evaluateStock({
    closes: [10, Number.NaN, 11],
    volumes: [1000, 1200, Number.NaN],
    eventRisk: 'none',
  });

  expect(result.action).toBe('watch');
  expect(result.signals.trend).toBe('mixed');
  expect(result.signals.volume).toBe('neutral');
  expect(result.signals.risk).toBe('elevated');
});

test('degrades safely when closes and volumes lengths mismatch', () => {
  const result = evaluateStock({
    closes: [10, 10.5, 11],
    volumes: [1000, 1200],
    eventRisk: 'none',
  });

  expect(result.action).toBe('watch');
  expect(result.signals.trend).toBe('mixed');
  expect(result.signals.volume).toBe('neutral');
  expect(result.signals.risk).toBe('elevated');
});

test('fills key output fields', () => {
  const result = evaluateStock({
    closes: [10, 10.6, 10.9, 11.2],
    volumes: [1000, 1050, 1110, 1200],
    eventRisk: 'none',
  });

  expect(result.reasons.length).toBeGreaterThan(0);
  expect(result.risks.length).toBeGreaterThan(0);
  expect(result.waitCondition.length).toBeGreaterThan(0);
});
