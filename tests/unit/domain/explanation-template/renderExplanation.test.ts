import { renderExplanation } from '../../../../src/domain/explanation-template/renderExplanation';

test('renders bounded explanation from a structured result', () => {
  const output = renderExplanation({
    action: 'watch',
    confidence: 62,
    reasons: ['Trend is mixed'],
    risks: ['Volatility is elevated'],
    waitCondition: 'Wait for stronger volume confirmation',
  });

  expect(output.summary).toMatch(/watch/i);
  expect(output.reasonLines).toEqual(['Trend is mixed']);
  expect(output.riskLines).toEqual(['Volatility is elevated']);
  expect(output.waitLine).toBe('Wait for stronger volume confirmation');
});
