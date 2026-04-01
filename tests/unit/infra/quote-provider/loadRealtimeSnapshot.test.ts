import { describe, expect, test, vi } from 'vitest';

import type { FallbackQuote } from '../../../../src/infra/quote-provider/fetchFallbackQuote';
import type { PrimaryQuote } from '../../../../src/infra/quote-provider/fetchPrimaryQuote';
import { loadRealtimeSnapshot } from '../../../../src/infra/quote-provider/loadRealtimeSnapshot';

function createPrimaryQuote(overrides: Partial<PrimaryQuote> = {}): PrimaryQuote {
  return {
    provider: 'primary',
    sourceName: 'eastmoney',
    ticker: '600519',
    name: 'Kweichow Moutai',
    market: 'SSE',
    providerSymbol: 'sh600519',
    quoteTime: '2026-04-01T10:15:00+08:00',
    bars: [
      { time: '2026-04-01T10:11:00+08:00', close: 1711, volume: 1001 },
      { time: '2026-04-01T10:12:00+08:00', close: 1712, volume: 1002 },
      { time: '2026-04-01T10:13:00+08:00', close: 1713, volume: 1003 },
      { time: '2026-04-01T10:14:00+08:00', close: 1714, volume: 1004 },
      { time: '2026-04-01T10:15:00+08:00', close: 1715, volume: 1005 },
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
    quoteTime: '2026-04-01T10:15:00+08:00',
    bars: [
      { time: '2026-04-01T10:11:00+08:00', close: 1711, volume: 1001 },
      { time: '2026-04-01T10:12:00+08:00', close: 1712, volume: 1002 },
      { time: '2026-04-01T10:13:00+08:00', close: 1713, volume: 1003 },
      { time: '2026-04-01T10:14:00+08:00', close: 1714, volume: 1004 },
      { time: '2026-04-01T10:15:00+08:00', close: 1715, volume: 1005 },
    ],
    ...overrides,
  };
}

describe('loadRealtimeSnapshot', () => {
  test('uses primary when primary passes validation and freshness checks', async () => {
    const fetchPrimary = vi.fn().mockResolvedValue(createPrimaryQuote());
    const fetchFallback = vi.fn().mockResolvedValue(createFallbackQuote());

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T10:16:00+08:00',
      }),
    ).resolves.toMatchObject({
      sourceName: 'eastmoney',
      usedFallback: false,
      freshness: 'active',
      quoteTime: '2026-04-01T10:15:00+08:00',
    });

    expect(fetchPrimary).toHaveBeenCalledTimes(1);
    expect(fetchFallback).not.toHaveBeenCalled();
  });

  test('uses fallback when primary times out', async () => {
    const fetchPrimary = vi.fn().mockRejectedValue(new Error('Primary quote timeout.'));
    const fetchFallback = vi.fn().mockResolvedValue(createFallbackQuote());

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T10:16:00+08:00',
      }),
    ).resolves.toMatchObject({
      sourceName: 'tencent',
      usedFallback: true,
      freshness: 'active',
    });

    expect(fetchPrimary).toHaveBeenCalledTimes(1);
    expect(fetchFallback).toHaveBeenCalledTimes(1);
  });

  test('uses fallback when primary normalization fails', async () => {
    const fetchPrimary = vi.fn().mockResolvedValue(
      createPrimaryQuote({
        ticker: '000001',
        providerSymbol: 'sz000001',
        market: 'SZSE',
      }),
    );
    const fetchFallback = vi.fn().mockResolvedValue(createFallbackQuote());

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T10:16:00+08:00',
      }),
    ).resolves.toMatchObject({
      sourceName: 'tencent',
      usedFallback: true,
      freshness: 'active',
    });
  });

  test('uses fallback when primary is stale during an active session', async () => {
    const fetchPrimary = vi.fn().mockResolvedValue(
      createPrimaryQuote({
        quoteTime: '2026-04-01T10:00:00+08:00',
      }),
    );
    const fetchFallback = vi.fn().mockResolvedValue(
      createFallbackQuote({
        quoteTime: '2026-04-01T10:29:00+08:00',
        bars: [
          { time: '2026-04-01T10:25:00+08:00', close: 1715, volume: 1005 },
          { time: '2026-04-01T10:26:00+08:00', close: 1716, volume: 1006 },
          { time: '2026-04-01T10:27:00+08:00', close: 1717, volume: 1007 },
          { time: '2026-04-01T10:28:00+08:00', close: 1718, volume: 1008 },
          { time: '2026-04-01T10:29:00+08:00', close: 1719, volume: 1009 },
        ],
      }),
    );

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T10:30:00+08:00',
      }),
    ).resolves.toMatchObject({
      sourceName: 'tencent',
      usedFallback: true,
      freshness: 'active',
      quoteTime: '2026-04-01T10:29:00+08:00',
    });
  });

  test('allows the latest same-day quote after market close', async () => {
    const fetchPrimary = vi.fn().mockResolvedValue(
      createPrimaryQuote({
        quoteTime: '2026-04-01T14:59:00+08:00',
        bars: [
          { time: '2026-04-01T14:55:00+08:00', close: 1715, volume: 1005 },
          { time: '2026-04-01T14:56:00+08:00', close: 1716, volume: 1006 },
          { time: '2026-04-01T14:57:00+08:00', close: 1717, volume: 1007 },
          { time: '2026-04-01T14:58:00+08:00', close: 1718, volume: 1008 },
          { time: '2026-04-01T14:59:00+08:00', close: 1719, volume: 1009 },
        ],
      }),
    );
    const fetchFallback = vi.fn();

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T15:10:00+08:00',
      }),
    ).resolves.toMatchObject({
      sourceName: 'eastmoney',
      usedFallback: false,
      freshness: 'market_closed',
      quoteTime: '2026-04-01T14:59:00+08:00',
    });
  });

  test('accepts post-close provider timestamps when the latest retained bar is the closing minute', async () => {
    const fetchPrimary = vi.fn().mockRejectedValue(new Error('Primary quote timeout.'));
    const fetchFallback = vi.fn().mockResolvedValue(
      createFallbackQuote({
        quoteTime: '2026-04-01T16:14:12+08:00',
        bars: [
          { time: '2026-04-01T14:56:00+08:00', close: 1720, volume: 1010 },
          { time: '2026-04-01T14:57:00+08:00', close: 1721, volume: 1011 },
          { time: '2026-04-01T14:58:00+08:00', close: 1722, volume: 1012 },
          { time: '2026-04-01T14:59:00+08:00', close: 1723, volume: 1013 },
          { time: '2026-04-01T15:00:00+08:00', close: 1724, volume: 1014 },
        ],
      }),
    );

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T17:10:00+08:00',
      }),
    ).resolves.toMatchObject({
      sourceName: 'tencent',
      usedFallback: true,
      freshness: 'market_closed',
      quoteTime: '2026-04-01T16:14:12+08:00',
    });
  });

  test('uses fallback when a market-closed primary quote is same-day but not latest', async () => {
    const fetchPrimary = vi.fn().mockResolvedValue(
      createPrimaryQuote({
        quoteTime: '2026-04-01T14:30:00+08:00',
        bars: [
          { time: '2026-04-01T14:26:00+08:00', close: 1715, volume: 1005 },
          { time: '2026-04-01T14:27:00+08:00', close: 1716, volume: 1006 },
          { time: '2026-04-01T14:28:00+08:00', close: 1717, volume: 1007 },
          { time: '2026-04-01T14:29:00+08:00', close: 1718, volume: 1008 },
          { time: '2026-04-01T14:30:00+08:00', close: 1719, volume: 1009 },
        ],
      }),
    );
    const fetchFallback = vi.fn().mockResolvedValue(
      createFallbackQuote({
        quoteTime: '2026-04-01T14:59:00+08:00',
        bars: [
          { time: '2026-04-01T14:55:00+08:00', close: 1720, volume: 1010 },
          { time: '2026-04-01T14:56:00+08:00', close: 1721, volume: 1011 },
          { time: '2026-04-01T14:57:00+08:00', close: 1722, volume: 1012 },
          { time: '2026-04-01T14:58:00+08:00', close: 1723, volume: 1013 },
          { time: '2026-04-01T14:59:00+08:00', close: 1724, volume: 1014 },
        ],
      }),
    );

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T15:10:00+08:00',
      }),
    ).resolves.toMatchObject({
      sourceName: 'tencent',
      usedFallback: true,
      freshness: 'market_closed',
      quoteTime: '2026-04-01T14:59:00+08:00',
    });
  });

  test('fails when both providers are stale during an active session', async () => {
    const fetchPrimary = vi.fn().mockResolvedValue(
      createPrimaryQuote({
        quoteTime: '2026-04-01T10:00:00+08:00',
      }),
    );
    const fetchFallback = vi.fn().mockResolvedValue(
      createFallbackQuote({
        quoteTime: '2026-04-01T10:05:00+08:00',
      }),
    );

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T10:30:00+08:00',
      }),
    ).rejects.toThrow(/realtime|provider|unavailable|stale/i);
  });

  test('fails when both providers throw', async () => {
    const fetchPrimary = vi.fn().mockRejectedValue(new Error('Primary quote timeout.'));
    const fetchFallback = vi.fn().mockRejectedValue(new Error('Fallback quote timeout.'));

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T10:16:00+08:00',
      }),
    ).rejects.toThrow(/realtime|provider|unavailable/i);
  });

  test('preserves usedFallback, sourceName, and lunch-break freshness metadata', async () => {
    const fetchPrimary = vi.fn().mockRejectedValue(new Error('Primary quote timeout.'));
    const fetchFallback = vi.fn().mockResolvedValue(
      createFallbackQuote({
        quoteTime: '2026-04-01T11:29:00+08:00',
        bars: [
          { time: '2026-04-01T11:25:00+08:00', close: 1715, volume: 1005 },
          { time: '2026-04-01T11:26:00+08:00', close: 1716, volume: 1006 },
          { time: '2026-04-01T11:27:00+08:00', close: 1717, volume: 1007 },
          { time: '2026-04-01T11:28:00+08:00', close: 1718, volume: 1008 },
          { time: '2026-04-01T11:29:00+08:00', close: 1719, volume: 1009 },
        ],
      }),
    );

    await expect(
      loadRealtimeSnapshot('600519', {
        fetchPrimary,
        fetchFallback,
        now: () => '2026-04-01T11:40:00+08:00',
      }),
    ).resolves.toMatchObject({
      sourceName: 'tencent',
      usedFallback: true,
      freshness: 'lunch_break',
      quoteTime: '2026-04-01T11:29:00+08:00',
    });
  });
});
