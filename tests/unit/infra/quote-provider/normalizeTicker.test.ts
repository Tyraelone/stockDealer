import { describe, expect, test } from 'vitest';

import { normalizeTicker } from '../../../../src/infra/quote-provider/normalizeTicker';

describe('normalizeTicker', () => {
  test('maps 600519 to SSE provider symbol', () => {
    expect(normalizeTicker('600519')).toEqual({
      inputTicker: '600519',
      exchange: 'SSE',
      providerSymbol: 'sh600519',
    });
  });

  test('maps 300750 to SZSE provider symbol', () => {
    expect(normalizeTicker('300750')).toEqual({
      inputTicker: '300750',
      exchange: 'SZSE',
      providerSymbol: 'sz300750',
    });
  });

  test('rejects prefixed input', () => {
    expect(() => normalizeTicker('sh600519')).toThrow(/6-digit/i);
  });

  test('rejects unsupported code families', () => {
    expect(() => normalizeTicker('510300')).toThrow(/unsupported/i);
  });
});
