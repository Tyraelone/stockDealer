import { renderExplanation } from '../../../../src/domain/explanation-template/renderExplanation';

test('renders bounded explanation from a structured result', () => {
  const output = renderExplanation({
    action: 'watch',
    confidence: 62,
    reasons: ['Trend is mixed'],
    risks: ['Volatility is elevated'],
    waitCondition: 'Wait for stronger volume confirmation',
  });

  expect(output.summary).toContain('watch');
  expect(output.summary).toContain('62/100');
  expect(output.reasonLines).toEqual(['Trend is mixed']);
  expect(output.riskLines).toEqual(['Volatility is elevated']);
  expect(output.waitLine).toBe('Wait for stronger volume confirmation');
});

test('trims oversized reasons and risks to the bounded output contract', () => {
  const output = renderExplanation({
    action: 'buy',
    confidence: 84,
    reasons: ['Reason 1', 'Reason 2', 'Reason 3', 'Reason 4'],
    risks: ['Risk 1', 'Risk 2', 'Risk 3'],
    waitCondition: 'Wait for a pullback that keeps trend and volume intact.',
  });

  expect(output.reasonLines).toEqual(['Reason 1', 'Reason 2', 'Reason 3']);
  expect(output.riskLines).toEqual(['Risk 1', 'Risk 2']);
});
