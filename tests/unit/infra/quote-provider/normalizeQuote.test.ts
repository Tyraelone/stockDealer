import { describe, expect, test } from 'vitest';

import type { FallbackQuote } from '../../../../src/infra/quote-provider/fetchFallbackQuote';
import type { PrimaryQuote } from '../../../../src/infra/quote-provider/fetchPrimaryQuote';
import { normalizeQuote } from '../../../../src/infra/quote-provider/normalizeQuote';

function createPrimaryQuote(overrides: Partial<PrimaryQuote> = {}): PrimaryQuote {
  return {
    provider: 'primary',
    sourceName: 'eastmoney',
    ticker: '600519',
    name: 'Kweichow Moutai',
    market: 'SSE',
    providerSymbol: 'sh600519',
    quoteTime: '2026-04-01T10:16:00+08:00',
    bars: [
      { time: '2026-04-01T10:10:00+08:00', close: 1710, volume: 1000 },
      { time: '2026-04-01T10:11:00+08:00', close: 1711, volume: 1001 },
      { time: '2026-04-01T10:12:00+08:00', close: 1712, volume: 1002 },
      { time: '2026-04-01T10:13:00+08:00', close: 1713, volume: 1003 },
      { time: '2026-04-01T10:14:00+08:00', close: 1714, volume: 1004 },
      { time: '2026-04-01T10:15:00+08:00', close: 1715, volume: 1005 },
      { time: '2026-04-01T10:16:00+08:00', close: 1716, volume: 1006 },
    ],
    ...overrides,
  };
}

function createFallbackQuote(overrides: Partial<FallbackQuote> = {}): FallbackQuote {
  return {
    provider: 'fallback',
    sourceName: 'tencent',
    ticker: '600519',
    name: 'Kweichow Moutai',
    market: 'SSE',
    providerSymbol: 'sh600519',
    bars: [
      { time: '2026-04-01T10:10:00+08:00', close: 1710, volume: 1000 },
      { time: '2026-04-01T10:11:00+08:00', close: 1711, volume: 1001 },
      { time: '2026-04-01T10:12:00+08:00', close: 1712, volume: 1002 },
      { time: '2026-04-01T10:13:00+08:00', close: 1713, volume: 1003 },
      { time: '2026-04-01T10:14:00+08:00', close: 1714, volume: 1004 },
    ],
    ...overrides,
  };
}

describe('normalizeQuote', () => {
  test('converts a longer same-day ascending series into the latest five 1-minute bars', () => {
    expect(normalizeQuote(createPrimaryQuote(), '600519')).toEqual({
      ticker: '600519',
      name: 'Kweichow Moutai',
      market: 'SSE',
      closes: [1712, 1713, 1714, 1715, 1716],
      volumes: [1002, 1003, 1004, 1005, 1006],
      eventRisk: 'none',
      quoteTime: '2026-04-01T10:16:00+08:00',
      sourceName: 'eastmoney',
      usedFallback: false,
      freshness: 'active',
    });
  });

  test('rejects fewer than five bars', () => {
    expect(() =>
      normalizeQuote(
        createPrimaryQuote({
          bars: createPrimaryQuote().bars.slice(0, 4),
        }),
        '600519',
      ),
    ).toThrow(/five|bars|snapshot|same-day/i);
  });

  test('rejects cross-day series', () => {
    expect(() =>
      normalizeQuote(
        createPrimaryQuote({
          bars: [
            { time: '2026-03-31T14:58:00+08:00', close: 1708, volume: 998 },
            { time: '2026-03-31T14:59:00+08:00', close: 1709, volume: 999 },
            { time: '2026-04-01T09:30:00+08:00', close: 1710, volume: 1000 },
            { time: '2026-04-01T09:31:00+08:00', close: 1711, volume: 1001 },
            { time: '2026-04-01T09:32:00+08:00', close: 1712, volume: 1002 },
          ],
        }),
        '600519',
      ),
    ).toThrow(/same-day|cross-day|snapshot/i);
  });

  test('rejects non-ascending timestamps', () => {
    expect(() =>
      normalizeQuote(
        createPrimaryQuote({
          bars: [
            { time: '2026-04-01T10:10:00+08:00', close: 1710, volume: 1000 },
            { time: '2026-04-01T10:12:00+08:00', close: 1712, volume: 1002 },
            { time: '2026-04-01T10:11:00+08:00', close: 1711, volume: 1001 },
            { time: '2026-04-01T10:13:00+08:00', close: 1713, volume: 1003 },
            { time: '2026-04-01T10:14:00+08:00', close: 1714, volume: 1004 },
          ],
        }),
        '600519',
      ),
    ).toThrow(/ascending|order|snapshot/i);
  });

  test('rejects same-day bars that are not contiguous one-minute intervals', () => {
    expect(() =>
      normalizeQuote(
        createPrimaryQuote({
          bars: [
            { time: '2026-04-01T10:10:00+08:00', close: 1710, volume: 1000 },
            { time: '2026-04-01T10:11:00+08:00', close: 1711, volume: 1001 },
            { time: '2026-04-01T10:13:00+08:00', close: 1713, volume: 1003 },
            { time: '2026-04-01T10:14:00+08:00', close: 1714, volume: 1004 },
            { time: '2026-04-01T10:15:00+08:00', close: 1715, volume: 1005 },
          ],
        }),
        '600519',
      ),
    ).toThrow(/contiguous|1-minute|snapshot/i);
  });

  test('rejects invalid numeric values', () => {
    expect(() =>
      normalizeQuote(
        createPrimaryQuote({
          bars: [
            { time: '2026-04-01T10:10:00+08:00', close: 1710, volume: 1000 },
            { time: '2026-04-01T10:11:00+08:00', close: 1711, volume: 1001 },
            { time: '2026-04-01T10:12:00+08:00', close: Number.NaN, volume: 1002 },
            { time: '2026-04-01T10:13:00+08:00', close: 1713, volume: 1003 },
            { time: '2026-04-01T10:14:00+08:00', close: 1714, volume: 1004 },
          ],
        }),
        '600519',
      ),
    ).toThrow(/number|numeric|snapshot/i);
  });

  test('rejects wrong returned ticker', () => {
    expect(() =>
      normalizeQuote(
        createPrimaryQuote({
          ticker: '000001',
          providerSymbol: 'sz000001',
          market: 'SZSE',
        }),
        '600519',
      ),
    ).toThrow(/ticker/i);
  });

  test('prefers adapter quoteTime when available', () => {
    expect(
      normalizeQuote(
        createPrimaryQuote({
          quoteTime: '2026-04-01T10:17:00+08:00',
        }),
        '600519',
      ).quoteTime,
    ).toBe('2026-04-01T10:17:00+08:00');
  });

  test('falls back to the latest retained bar time when quoteTime is absent', () => {
    expect(normalizeQuote(createFallbackQuote(), '600519')).toMatchObject({
      quoteTime: '2026-04-01T10:14:00+08:00',
      sourceName: 'tencent',
      usedFallback: true,
      freshness: 'active',
    });
  });
});
