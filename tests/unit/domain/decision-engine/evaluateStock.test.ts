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
