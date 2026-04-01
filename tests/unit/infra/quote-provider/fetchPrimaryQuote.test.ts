import { afterEach, describe, expect, test, vi } from 'vitest';

import { fetchPrimaryQuote } from '../../../../src/infra/quote-provider/fetchPrimaryQuote';

type MockResponse = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

function createJsonResponse(body: unknown, status = 200): MockResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('fetchPrimaryQuote', () => {
  test('parses the current eastmoney payload shape', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: '贵州茅台',
          market: 1,
          klines: [
            '2026-04-01 09:31,1464.49,1460.00,1464.49,1458.06,1042',
            '2026-04-01 09:32,1458.04,1463.00,1463.00,1455.04,725',
          ],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).resolves.toEqual({
      provider: 'primary',
      sourceName: 'eastmoney',
      ticker: '600519',
      name: '贵州茅台',
      market: 'SSE',
      providerSymbol: 'sh600519',
      bars: [
        {
          time: '2026-04-01T09:31:00+08:00',
          close: 1460,
          volume: 1042,
        },
        {
          time: '2026-04-01T09:32:00+08:00',
          close: 1463,
          volume: 725,
        },
      ],
    });
  });

  test('parses a valid payload into a raw provider result', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          quoteTime: '2026-04-01T10:15:00+08:00',
          klines: [
            '2026-04-01 10:13:00,1710.00,1200',
            '2026-04-01 10:14:00,1711.20,1300',
          ],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).resolves.toEqual({
      provider: 'primary',
      sourceName: 'eastmoney',
      ticker: '600519',
      name: 'Kweichow Moutai',
      market: 'SSE',
      providerSymbol: 'sh600519',
      quoteTime: '2026-04-01T10:15:00+08:00',
      bars: [
        {
          time: '2026-04-01T10:13:00+08:00',
          close: 1710,
          volume: 1200,
        },
        {
          time: '2026-04-01T10:14:00+08:00',
          close: 1711.2,
          volume: 1300,
        },
      ],
    });
  });

  test('rejects payloads with missing required fields', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/malformed|required/i);
  });

  test('rejects payloads whose symbol does not match the requested ticker', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '000001',
          name: 'Ping An Bank',
          market: 'SZSE',
          klines: ['2026-04-01 10:14:00,11.00,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/ticker/i);
  });

  test('rejects contradictory market metadata for the requested ticker', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SZSE',
          klines: ['2026-04-01 10:14:00,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/market|exchange/i);
  });

  test('rejects malformed bar timestamps with non-time text', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          klines: ['2026-04-01 nope,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/timestamp|malformed/i);
  });

  test('rejects malformed bar timestamps with invalid seconds', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          klines: ['2026-04-01T10:13:xx,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/timestamp|malformed/i);
  });

  test('rejects impossible bar clock values', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          klines: ['2026-04-01 29:99:99,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/timestamp|malformed/i);
  });

  test('rejects impossible bar calendar dates', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          klines: ['2026-02-31 10:15:00,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/timestamp|malformed/i);
  });

  test('rejects malformed quoteTime metadata', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          quoteTime: '2026-04-01T10:15:xx+08:00',
          klines: ['2026-04-01 10:14:00,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|timestamp|malformed/i);
  });

  test('rejects non-string quoteTime metadata', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          quoteTime: 1711953300000,
          klines: ['2026-04-01 10:14:00,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|metadata|malformed/i);
  });

  test('rejects impossible quoteTime calendar dates', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          quoteTime: '2026-02-31T10:15:00+08:00',
          klines: ['2026-04-01 10:14:00,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|timestamp|malformed/i);
  });

  test('rejects quoteTime metadata with impossible timezone hour offset', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          quoteTime: '2026-04-01T10:15:00+25:00',
          klines: ['2026-04-01 10:14:00,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|timestamp|malformed/i);
  });

  test('rejects quoteTime metadata with impossible timezone minute offset', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          code: '600519',
          name: 'Kweichow Moutai',
          market: 'SSE',
          quoteTime: '2026-04-01T10:15:00+08:99',
          klines: ['2026-04-01 10:14:00,1711.20,1300'],
        },
      }),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|timestamp|malformed/i);
  });

  test('rejects non-200 responses', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse(
        {
          data: {
            code: '600519',
            name: 'Kweichow Moutai',
            market: 'SSE',
            klines: ['2026-04-01 10:14:00,1711.20,1300'],
          },
        },
        503,
      ),
    );

    await expect(fetchPrimaryQuote('600519', fetchImpl)).rejects.toThrow(/503|status/i);
  });

  test('rejects timeout failures from fetch', async () => {
    vi.useFakeTimers();

    const fetchImpl = vi.fn((_, init) =>
      new Promise<never>((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      }),
    );

    const promise = fetchPrimaryQuote('600519', fetchImpl);
    const assertion = expect(promise).rejects.toThrow(/timeout/i);
    await vi.advanceTimersByTimeAsync(2001);

    await assertion;
  });
});
